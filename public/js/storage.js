// Offline-first encrypted storage (IndexedDB + localStorage fallback) & Online Cloud Sync engine
import { deriveAuthHash, encryptVault, decryptVault } from './crypto.js';
import { createInitialState } from './defaults.js';

const DB_NAME = 'caderno_docente_db';
const DB_VERSION = 1;
const STORE_NAME = 'vault';
const VAULT_RECORD_KEY = 'encrypted_vault_v1';
const SESSION_KEY = 'caderno_session_pwd_v1';

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function idbGet(key) {
  const db = await openDB();
  if (!db) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

async function idbSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch { /* quota fallback handled by IndexedDB */ }
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(val, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export class VaultManager {
  constructor(onSyncStatusChange) {
    this.onSyncStatusChange = onSyncStatusChange || (() => {});
    this.password = null;
    this.authHash = null;
    this.state = null;
    this.revision = 0;
    this.dirty = false;
    this.syncEndpoint = '/.netlify/functions/sync';
    this.cloudAvailable = false;
    this.saveTimer = null;
    this.syncStatus = navigator.onLine ? 'local' : 'offline';

    window.addEventListener('online', () => this.handleConnectivityChange());
    window.addEventListener('offline', () => this.handleConnectivityChange());
  }

  setStatus(status, label) {
    this.syncStatus = status;
    this.onSyncStatusChange(status, label);
  }

  async checkInitialStatus() {
    const localRec = await idbGet(VAULT_RECORD_KEY);
    let remoteStatus = { available: false, initialized: false, revision: 0 };

    if (navigator.onLine) {
      try {
        const res = await fetch(`${this.syncEndpoint}?status=1`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.available) {
            remoteStatus = data;
            this.cloudAvailable = true;
          }
        }
      } catch {
        this.cloudAvailable = false;
      }
    }

    return {
      hasLocal: Boolean(localRec && localRec.envelope),
      localRevision: localRec?.revision || 0,
      localUpdatedAt: localRec?.updatedAt || null,
      cloudAvailable: this.cloudAvailable,
      hasRemote: Boolean(remoteStatus.initialized),
      remoteRevision: remoteStatus.revision || 0
    };
  }

  getSavedSessionPassword() {
    try {
      return sessionStorage.getItem(SESSION_KEY) || null;
    } catch { return null; }
  }

  setSavedSessionPassword(pwd, remember) {
    try {
      if (remember && pwd) sessionStorage.setItem(SESSION_KEY, pwd);
      else sessionStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
  }

  async createNewVault(password, remember = true) {
    const state = createInitialState();
    const authHash = await deriveAuthHash(password);
    const envelope = await encryptVault(state, password);
    this.password = password;
    this.authHash = authHash;
    this.state = state;
    this.revision = 1;
    this.dirty = true;
    this.setSavedSessionPassword(password, remember);

    await idbSet(VAULT_RECORD_KEY, {
      authHash,
      revision: this.revision,
      updatedAt: state.updatedAt,
      dirty: true,
      envelope
    });

    await this.pushToCloud(true);
    return this.state;
  }

  async unlockVault(password, remember = true) {
    const localRec = await idbGet(VAULT_RECORD_KEY);
    const authHash = await deriveAuthHash(password);

    let remoteData = null;
    let remoteAuthRejected = false;

    if (navigator.onLine) {
      try {
        const res = await fetch(this.syncEndpoint, {
          headers: { 'X-Vault-Auth': authHash },
          cache: 'no-store'
        });
        if (res.status === 401) {
          remoteAuthRejected = true;
        } else if (res.ok) {
          const json = await res.json();
          this.cloudAvailable = true;
          if (json && json.initialized && json.envelope) {
            remoteData = json;
          }
        }
      } catch {
        // Offline or static-only host -> fall back cleanly to local IndexedDB
      }
    }

    if (remoteAuthRejected && !localRec) {
      throw new Error('Palavra-passe incorreta.');
    }

    let chosenState = null;
    let chosenRevision = 0;

    // If local exists and has unsynced offline edits, decrypt local first
    if (localRec && localRec.envelope) {
      const localState = await decryptVault(localRec.envelope, password);
      if (remoteData && remoteData.revision > (localRec.revision || 0) && !localRec.dirty) {
        chosenState = await decryptVault(remoteData.envelope, password);
        chosenRevision = remoteData.revision;
      } else {
        chosenState = localState;
        chosenRevision = localRec.revision || 1;
        if (localRec.dirty) this.dirty = true;
      }
    } else if (remoteData && remoteData.envelope) {
      chosenState = await decryptVault(remoteData.envelope, password);
      chosenRevision = remoteData.revision || 1;
    } else {
      throw new Error('Nenhum cofre encontrado. Cria uma palavra-passe para iniciar.');
    }

    this.password = password;
    this.authHash = authHash;
    this.state = chosenState;
    this.revision = chosenRevision;
    this.setSavedSessionPassword(password, remember);

    // Cache decrypted-then-rehydrated local copy so offline iPad always has latest
    const freshEnvelope = localRec?.envelope && !remoteData
      ? localRec.envelope
      : (remoteData?.envelope || await encryptVault(chosenState, password));

    await idbSet(VAULT_RECORD_KEY, {
      authHash,
      revision: this.revision,
      updatedAt: chosenState.updatedAt || new Date().toISOString(),
      dirty: this.dirty,
      envelope: freshEnvelope
    });

    if (this.dirty && navigator.onLine && this.cloudAvailable) {
      this.pushToCloud(false);
    } else if (!navigator.onLine) {
      this.setStatus('offline', 'Offline · iPad');
    } else if (this.cloudAvailable) {
      this.setStatus('synced', 'Online · Sincronizado');
    } else {
      this.setStatus('local', 'Guardado localmente');
    }

    return this.state;
  }

  scheduleSave() {
    if (!this.state || !this.password) return;
    this.state.updatedAt = new Date().toISOString();
    this.dirty = true;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.persistNow(), 450);
  }

  async persistNow() {
    if (!this.state || !this.password) return;
    const envelope = await encryptVault(this.state, this.password);
    await idbSet(VAULT_RECORD_KEY, {
      authHash: this.authHash,
      revision: this.revision,
      updatedAt: this.state.updatedAt,
      dirty: true,
      envelope
    });

    if (!navigator.onLine) {
      this.setStatus('offline', 'Offline · Guardado');
      return;
    }

    await this.pushToCloud(false);
  }

  async pushToCloud(force = false) {
    if (!this.password || !this.state) return false;
    if (!navigator.onLine) {
      this.setStatus('offline', 'Offline · Pendente');
      return false;
    }

    this.setStatus('syncing', 'A sincronizar...');
    const envelope = await encryptVault(this.state, this.password);

    try {
      const res = await fetch(this.syncEndpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Vault-Auth': this.authHash
        },
        body: JSON.stringify({
          authHash: this.authHash,
          baseRevision: this.revision,
          force,
          envelope
        })
      });

      if (res.status === 404 || res.status === 405) {
        this.cloudAvailable = false;
        this.dirty = false;
        await idbSet(VAULT_RECORD_KEY, {
          authHash: this.authHash,
          revision: this.revision,
          updatedAt: this.state.updatedAt,
          dirty: false,
          envelope
        });
        this.setStatus('local', 'Local · Offline pronto');
        return false;
      }

      if (res.status === 409) {
        // Conflict: server has newer revision; prefer local push if forced or notify
        const data = await res.json();
        this.revision = data.serverRevision || this.revision;
        this.setStatus('conflict', 'Conflito · Clica para sincronizar');
        return false;
      }

      if (!res.ok) {
        this.setStatus('local', 'Guardado localmente');
        return false;
      }

      const data = await res.json();
      this.cloudAvailable = true;
      this.revision = data.revision || this.revision + 1;
      this.dirty = false;

      await idbSet(VAULT_RECORD_KEY, {
        authHash: this.authHash,
        revision: this.revision,
        updatedAt: data.updatedAt || this.state.updatedAt,
        dirty: false,
        envelope
      });

      this.setStatus('synced', 'Online · Sincronizado');
      return true;
    } catch {
      this.setStatus(navigator.onLine ? 'local' : 'offline', navigator.onLine ? 'Guardado localmente' : 'Offline · Pendente');
      return false;
    }
  }

  async pullFromCloud() {
    if (!this.password || !navigator.onLine) return false;
    this.setStatus('syncing', 'A verificar nuvem...');
    try {
      const res = await fetch(this.syncEndpoint, {
        headers: { 'X-Vault-Auth': this.authHash },
        cache: 'no-store'
      });
      if (!res.ok) {
        this.setStatus('local', 'Guardado localmente');
        return false;
      }
      const data = await res.json();
      this.cloudAvailable = true;
      if (data && data.initialized && data.envelope && data.revision > this.revision) {
        this.state = await decryptVault(data.envelope, this.password);
        this.revision = data.revision;
        this.dirty = false;
        await idbSet(VAULT_RECORD_KEY, {
          authHash: this.authHash,
          revision: this.revision,
          updatedAt: data.updatedAt || new Date().toISOString(),
          dirty: false,
          envelope: data.envelope
        });
        this.setStatus('synced', 'Online · Atualizado');
        return true;
      }
      this.setStatus('synced', 'Online · Sincronizado');
      return false;
    } catch {
      this.setStatus('offline', 'Offline · Guardado');
      return false;
    }
  }

  async changePassword(currentPassword, newPassword) {
    if (currentPassword !== this.password) {
      throw new Error('A palavra-passe atual está incorreta.');
    }
    const oldAuthHash = this.authHash;
    const newAuthHash = await deriveAuthHash(newPassword);
    const envelope = await encryptVault(this.state, newPassword);

    this.password = newPassword;
    this.authHash = newAuthHash;
    this.setSavedSessionPassword(newPassword, Boolean(this.getSavedSessionPassword()));

    await idbSet(VAULT_RECORD_KEY, {
      authHash: newAuthHash,
      revision: this.revision,
      updatedAt: new Date().toISOString(),
      dirty: true,
      envelope
    });

    if (navigator.onLine && this.cloudAvailable) {
      await fetch(this.syncEndpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Vault-Auth': oldAuthHash
        },
        body: JSON.stringify({
          currentAuthHash: oldAuthHash,
          authHash: newAuthHash,
          force: true,
          envelope
        })
      }).catch(() => {});
    }
    this.setStatus(this.cloudAvailable ? 'synced' : 'local', this.cloudAvailable ? 'Online · Sincronizado' : 'Guardado localmente');
  }

  async exportEncryptedBackup() {
    const envelope = await encryptVault(this.state, this.password);
    return JSON.stringify({
      type: 'caderno-docente-encrypted-backup',
      exportedAt: new Date().toISOString(),
      envelope
    }, null, 2);
  }

  async importEncryptedBackup(fileText, password) {
    const parsed = JSON.parse(fileText);
    let data;
    if (parsed && parsed.envelope) {
      data = await decryptVault(parsed.envelope, password);
    } else if (parsed && parsed.groups && parsed.holidays) {
      data = parsed;
    } else {
      throw new Error('Ficheiro de cópia de segurança inválido.');
    }
    if (!this.password) {
      this.password = password;
      this.authHash = await deriveAuthHash(password);
    }
    this.state = data;
    this.dirty = true;
    await this.persistNow();
    return this.state;
  }

  async importTransferPackage(fileText, transferPassword) {
    if (!this.state || !this.password) {
      throw new Error('Desbloqueia primeiro o teu Caderno com a tua palavra-passe.');
    }
    const parsed = JSON.parse(fileText);
    let pkg = parsed;
    if (parsed && parsed.envelope) {
      pkg = await decryptVault(parsed.envelope, transferPassword);
    }
    if (!pkg || pkg.type !== 'caderno-docente-transfer-bundle') {
      throw new Error('Este ficheiro não é um pacote de importação de turma/sumários válido.');
    }

    let importedStudents = 0;
    let importedSummaries = 0;

    if (pkg.groupPatch) {
      const gp = pkg.groupPatch;
      let targetGroup = this.state.groups.find(g => g.id === gp.id)
        || this.state.groups.find(g => g.title === gp.title);

      if (!targetGroup) {
        targetGroup = {
          id: gp.id || `grp_${Date.now()}`,
          title: gp.title || 'Turma Importada',
          subtitle: gp.subtitle || '',
          color: gp.color || '#007681',
          archived: false,
          schedule: gp.schedule || [],
          students: [],
          randomPickedIds: [],
          tabs: [{ id: `tab_${Date.now()}`, title: '1.º Semestre', columns: [] }],
          attendanceColumns: [],
          notes: [],
          resources: [],
          units: []
        };
        this.state.groups.unshift(targetGroup);
      } else {
        if (gp.subtitle) targetGroup.subtitle = gp.subtitle;
        if (gp.color) targetGroup.color = gp.color;
        if (Array.isArray(gp.schedule) && gp.schedule.length) {
          targetGroup.schedule = gp.schedule;
        }
      }

      if (Array.isArray(gp.students) && gp.students.length) {
        // Replace demo students and merge/replace by student id or fixed number
        const existingNonDemo = (targetGroup.students || []).filter(s => !String(s.id || '').startsWith('st_demo_'));
        const existingById = new Map(existingNonDemo.map(s => [s.id, s]));
        const existingByNum = new Map(existingNonDemo.map(s => [Number(s.number), s]));

        const merged = [];
        const usedIds = new Set();
        for (const inc of gp.students) {
          const prev = existingById.get(inc.id) || existingByNum.get(Number(inc.number));
          const mergedStudent = {
            id: prev?.id || inc.id,
            number: Number(inc.number),
            name: inc.name,
            processNumber: inc.processNumber || prev?.processNumber || '',
            birthdate: inc.birthdate || prev?.birthdate || '',
            photo: inc.photo || prev?.photo || '',
            email: inc.email || prev?.email || '',
            note: inc.note || prev?.note || ''
          };
          merged.push(mergedStudent);
          usedIds.add(mergedStudent.id);
          importedStudents++;
        }
        for (const old of existingNonDemo) {
          if (!usedIds.has(old.id)) merged.push(old);
        }
        merged.sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
        targetGroup.students = merged;
      }
    }

    if (pkg.planning && typeof pkg.planning === 'object') {
      this.state.planning = this.state.planning || {};
      for (const [key, entry] of Object.entries(pkg.planning)) {
        this.state.planning[key] = entry;
        importedSummaries++;
      }
    }

    this.state.updatedAt = new Date().toISOString();
    this.dirty = true;
    await this.persistNow();
    return { importedStudents, importedSummaries };
  }

  handleConnectivityChange() {
    if (!this.password) return;
    if (navigator.onLine) {
      if (this.dirty) {
        this.pushToCloud(false);
      } else {
        this.pullFromCloud();
      }
    } else {
      this.setStatus('offline', 'Offline · iPad');
    }
  }

  lock() {
    this.password = null;
    this.authHash = null;
    this.state = null;
    this.setSavedSessionPassword(null, false);
  }
}
