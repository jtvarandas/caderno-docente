// Main Application Controller — Lock Screen, Sidebar, Dynamic Header, Router & Sync
import { ICONS } from './icons.js';
import { VaultManager } from './storage.js';
import { esc } from './utils.js';
import { renderTodayView } from './views/today.js';
import { renderGroupsView } from './views/groups.js';
import { renderGroupView } from './views/gradebook.js';
import { renderPlanningView } from './views/planning.js';
import { renderSchedulerView } from './views/scheduler.js';
import { renderCalendarView } from './views/calendar.js';
import {
  renderSettingsView,
  renderHolidaysView,
  renderMarkTypesView,
  renderRubricsView,
  renderGlobalNotesView,
  renderGlobalResourcesView
} from './views/settings.js';

const els = {
  lockScreen: document.getElementById('lock-screen'),
  lockHeading: document.getElementById('lock-heading'),
  lockSubtitle: document.getElementById('lock-subtitle'),
  lockModeBadge: document.getElementById('lock-mode-badge'),
  lockForm: document.getElementById('lock-form'),
  lockPassword: document.getElementById('lock-password'),
  lockConfirmWrap: document.getElementById('lock-confirm-wrap'),
  lockConfirm: document.getElementById('lock-password-confirm'),
  lockRemember: document.getElementById('lock-remember'),
  lockError: document.getElementById('lock-error'),
  lockSubmit: document.getElementById('lock-submit'),
  togglePwdVis: document.getElementById('toggle-pwd-vis'),
  lockImportBtn: document.getElementById('lock-import-btn'),
  lockImportFile: document.getElementById('lock-import-file'),

  appShell: document.getElementById('app-shell'),
  header: document.getElementById('app-header'),
  menuToggle: document.getElementById('menu-toggle-btn'),
  brandHome: document.getElementById('brand-home-btn'),
  headerGroupNav: document.getElementById('header-group-nav'),
  headerSearchWrap: document.getElementById('header-search-wrap'),
  headerSearchInput: document.getElementById('header-search-input'),
  syncStatusBtn: document.getElementById('sync-status-btn'),
  syncStatusText: document.getElementById('sync-status-text'),
  quickCalBtn: document.getElementById('quick-cal-btn'),
  lockNowBtn: document.getElementById('lock-now-btn'),
  headerMoreBtn: document.getElementById('header-more-btn'),

  sidebar: document.getElementById('app-sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  sidebarNav: document.getElementById('sidebar-nav'),
  sidebarPwaStatus: document.getElementById('sidebar-pwa-status'),

  main: document.getElementById('app-main'),
  popoverLayer: document.getElementById('popover-layer'),
  modalLayer: document.getElementById('modal-layer'),
  modalBackdrop: document.getElementById('modal-backdrop'),
  modalDialog: document.getElementById('modal-dialog'),
  toastContainer: document.getElementById('toast-container')
};

// Inject static header icons
els.quickCalBtn.innerHTML = ICONS.calendar;
els.lockNowBtn.innerHTML = ICONS.lock;
els.headerMoreBtn.innerHTML = ICONS.moreVert;

let currentRoute = 'today';
let currentParams = {};
let headerMoreItems = [];
let sidebarExpanded = { instruments: false, calendar: true };
let searchQuery = '';
let isSetupMode = false;
const uiCache = {};

const vault = new VaultManager((status, label) => {
  els.syncStatusBtn.dataset.status = status;
  els.syncStatusText.textContent = label || status;
});

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.textContent = msg;
  els.toastContainer.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 250);
  }, 2600);
}

// Sidebar open / close
function setSidebarOpen(open) {
  els.sidebar.classList.toggle('open', open);
  els.sidebarBackdrop.classList.toggle('hidden', !open);
}

els.menuToggle.addEventListener('click', () => setSidebarOpen(!els.sidebar.classList.contains('open')));
els.sidebarBackdrop.addEventListener('click', () => setSidebarOpen(false));
els.brandHome.addEventListener('click', () => navigate('today'));
els.quickCalBtn.addEventListener('click', () => navigate('calendar'));

els.lockNowBtn.addEventListener('click', () => {
  closeModal();
  closePopover();
  setSidebarOpen(false);
  vault.lock();
  showLockScreen();
});

els.syncStatusBtn.addEventListener('click', async () => {
  if (!navigator.onLine) {
    toast('Estás em modo offline. As alterações ficam guardadas e sincronizam ao voltar a ligação.');
    return;
  }
  if (vault.dirty) {
    const ok = await vault.pushToCloud(false);
    toast(ok ? 'Alterações sincronizadas com a nuvem!' : 'Guardado localmente no dispositivo.');
  } else {
    const updated = await vault.pullFromCloud();
    if (updated) {
      renderSidebar();
      renderCurrentRoute();
      toast('Dados atualizados a partir da nuvem.');
    } else {
      toast(vault.cloudAvailable ? 'Tudo sincronizado.' : 'Modo local ativo (dados encriptados no dispositivo).');
    }
  }
});

// Header search input
els.headerSearchInput.addEventListener('input', () => {
  searchQuery = els.headerSearchInput.value;
  if (currentRoute === 'group') renderCurrentRoute();
});

// Header more menu
els.headerMoreBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (headerMoreItems.length) openPopoverMenu(els.headerMoreBtn, headerMoreItems);
});

// Popover system
function closePopover() {
  els.popoverLayer.innerHTML = '';
  els.popoverLayer.classList.add('hidden');
}

function positionPopover(anchorEl, boxEl) {
  const rect = anchorEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  boxEl.style.top = '0px';
  boxEl.style.left = '0px';
  const bw = boxEl.offsetWidth || 220;
  const bh = boxEl.offsetHeight || 180;
  let top = rect.bottom + 6;
  let left = rect.left;
  if (left + bw > vw - 12) left = Math.max(12, rect.right - bw);
  if (top + bh > vh - 12) top = Math.max(12, rect.top - bh - 6);
  boxEl.style.top = `${top}px`;
  boxEl.style.left = `${left}px`;
}

function openPopoverMenu(anchorEl, items) {
  closePopover();
  const menu = document.createElement('div');
  menu.className = 'popover-menu';
  menu.innerHTML = items.map((it, idx) =>
    it.divider
      ? `<div class="popover-divider"></div>`
      : `<button class="popover-menu-item ${it.danger ? 'danger' : ''} ${it.active ? 'active' : ''}" data-idx="${idx}">${esc(it.label)}</button>`
  ).join('');
  els.popoverLayer.appendChild(menu);
  els.popoverLayer.classList.remove('hidden');
  positionPopover(anchorEl, menu);

  menu.querySelectorAll('[data-idx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = items[Number(btn.dataset.idx)];
      closePopover();
      if (item && item.onClick) item.onClick();
    });
  });
}

function openPopoverHtml(anchorEl, html, bindFn) {
  closePopover();
  const wrap = document.createElement('div');
  wrap.className = 'popover-surface';
  wrap.innerHTML = html;
  els.popoverLayer.appendChild(wrap);
  els.popoverLayer.classList.remove('hidden');
  positionPopover(anchorEl, wrap);
  if (bindFn) bindFn(wrap);
}

document.addEventListener('click', (e) => {
  if (!els.popoverLayer.classList.contains('hidden') && !e.target.closest('#popover-layer')) {
    closePopover();
  }
});

// Modal system
function openModal(html, bindFn) {
  closePopover();
  els.modalDialog.innerHTML = html;
  els.modalLayer.classList.remove('hidden');
  els.modalDialog.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', closeModal));
  if (bindFn) bindFn(els.modalDialog);
}

function closeModal() {
  els.modalLayer.classList.add('hidden');
  els.modalDialog.innerHTML = '';
}

els.modalBackdrop.addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closePopover();
    closeModal();
    setSidebarOpen(false);
  }
});

// Header styling (white global vs colored inside a group)
function resetDefaultHeader() {
  els.header.classList.remove('in-group');
  els.header.style.removeProperty('--header-group-color');
  els.headerGroupNav.innerHTML = '';
  els.headerGroupNav.classList.add('hidden');
  els.headerSearchWrap.classList.add('hidden');
  els.headerMoreBtn.classList.add('hidden');
  headerMoreItems = [];
}

function setHeaderMoreMenu(items) {
  headerMoreItems = items || [];
  els.headerMoreBtn.classList.toggle('hidden', headerMoreItems.length === 0);
}

function setGroupHeader(group, activeSection, handlers = {}) {
  els.header.classList.add('in-group');
  els.header.style.setProperty('--header-group-color', group.color || '#007681');
  els.headerGroupNav.classList.remove('hidden');
  els.headerSearchWrap.classList.toggle('hidden', activeSection === 'planning');
  els.headerSearchInput.value = searchQuery;

  els.headerGroupNav.innerHTML = `
    <button class="hnav-item ${activeSection === 'tabs' ? 'active' : ''}" id="hnav-guias">Guias ▾</button>
    <button class="hnav-item ${activeSection === 'attendance' ? 'active' : ''}" id="hnav-att">Assiduidade</button>
    <button class="hnav-item ${activeSection === 'planning' ? 'active' : ''}" id="hnav-plan">Programação</button>
    <button class="hnav-item" id="hnav-mais">Mais ▾</button>
  `;

  els.headerGroupNav.querySelector('#hnav-guias').addEventListener('click', (e) => {
    e.stopPropagation();
    const items = (group.tabs || []).map(t => ({
      label: t.title,
      active: activeSection === 'tabs' && handlers.activeTabId === t.id,
      onClick: () => handlers.onSelectTab ? handlers.onSelectTab(t.id) : navigate('group', { groupId: group.id, mode: 'tabs', tabId: t.id })
    }));
    items.push({ divider: true });
    items.push({
      label: '+ Nova guia',
      onClick: () => handlers.onAddTab ? handlers.onAddTab() : navigate('group', { groupId: group.id, mode: 'tabs' })
    });
    openPopoverMenu(e.currentTarget, items);
  });

  els.headerGroupNav.querySelector('#hnav-att').addEventListener('click', () => {
    navigate('group', { groupId: group.id, mode: 'attendance' });
  });

  els.headerGroupNav.querySelector('#hnav-plan').addEventListener('click', () => {
    navigate('planning', { groupId: group.id, subtab: 'week' });
  });

  els.headerGroupNav.querySelector('#hnav-mais').addEventListener('click', (e) => {
    e.stopPropagation();
    openPopoverMenu(e.currentTarget, [
      { label: '🎲 Aluno aleatório', onClick: () => handlers.onRandomStudent && handlers.onRandomStudent() },
      { label: '👥 Gerir / eliminar alunos', onClick: () => handlers.onManageStudents && handlers.onManageStudents() },
      { label: '➕ Adicionar aluno', onClick: () => handlers.onAddStudent && handlers.onAddStudent() },
      { label: '📥 Importar lista de texto', onClick: () => handlers.onImportStudents && handlers.onImportStudents() },
      { label: '📦 Importar pacote Additio (.enc)', onClick: () => handlers.onImportPackage && handlers.onImportPackage() },
      { divider: true },
      { label: '📝 Anotações do grupo', onClick: () => navigate('group', { groupId: group.id, mode: 'notes' }) },
      { label: '📁 Recursos do grupo', onClick: () => navigate('group', { groupId: group.id, mode: 'resources' }) },
      { label: '📊 Exportar CSV', onClick: () => handlers.onExportCsv && handlers.onExportCsv() },
      { divider: true },
      { label: '⚙️ Editar grupo e horário', onClick: () => handlers.onEditGroup && handlers.onEditGroup() },
      { label: '🧹 Limpar alunos de demonstração', onClick: () => handlers.onClearDemo && handlers.onClearDemo() }
    ]);
  });

  setHeaderMoreMenu([
    { label: 'Gerir / eliminar alunos', onClick: () => handlers.onManageStudents && handlers.onManageStudents() },
    { label: 'Importar pacote Additio (.enc)', onClick: () => handlers.onImportPackage && handlers.onImportPackage() },
    { label: 'Editar grupo e horário', onClick: () => handlers.onEditGroup && handlers.onEditGroup() },
    { label: 'Exportar CSV', onClick: () => handlers.onExportCsv && handlers.onExportCsv() }
  ]);
}

// Sidebar rendering (Additio exact structure!)
function renderSidebar() {
  if (!vault.state) return;
  const activeGroups = vault.state.groups.filter(g => !g.archived);

  els.sidebarNav.innerHTML = `
    <button class="sb-item ${currentRoute === 'today' ? 'active' : ''}" data-nav="today">
      <span class="sb-icon">${ICONS.sun}</span>
      <span>Hoje</span>
    </button>

    <button class="sb-item ${currentRoute === 'groups' ? 'active' : ''}" data-nav="groups">
      <span class="sb-icon">${ICONS.groups}</span>
      <span>Avaliação e grupos</span>
    </button>

    <div class="sb-group-dots">
      ${activeGroups.map(g => `
        <button class="sb-group-item ${currentRoute === 'group' && currentParams.groupId === g.id ? 'active' : ''}" data-nav-group="${esc(g.id)}">
          <span class="sb-dot" style="background:${esc(g.color || '#007681')}"></span>
          <span>${esc(g.title)}</span>
        </button>
      `).join('')}
    </div>

    <button class="sb-item ${currentRoute === 'planning' ? 'active' : ''}" data-nav="planning">
      <span class="sb-icon">${ICONS.planning}</span>
      <span>Programação e acompanhamento</span>
    </button>

    <button class="sb-item sb-accordion" data-toggle="instruments">
      <span class="sb-icon">${ICONS.instruments}</span>
      <span>Instrumentos de avaliação</span>
      <span class="sb-chev ${sidebarExpanded.instruments ? 'open' : ''}">${ICONS.chevronDown}</span>
    </button>
    <div class="sb-sublist ${sidebarExpanded.instruments ? '' : 'hidden'}">
      <button class="sb-subitem ${currentRoute === 'marktypes' ? 'active' : ''}" data-nav="marktypes">Tipos de avaliação</button>
      <button class="sb-subitem ${currentRoute === 'rubrics' ? 'active' : ''}" data-nav="rubrics">Rubricas</button>
    </div>

    <button class="sb-item sb-accordion" data-toggle="calendar">
      <span class="sb-icon">${ICONS.calendarColor}</span>
      <span>Calendário e recursos</span>
      <span class="sb-chev ${sidebarExpanded.calendar ? 'open' : ''}">${ICONS.chevronDown}</span>
    </button>
    <div class="sb-sublist ${sidebarExpanded.calendar ? '' : 'hidden'}">
      <button class="sb-subitem ${currentRoute === 'scheduler' ? 'active' : ''}" data-nav="scheduler">Horário</button>
      <button class="sb-subitem ${currentRoute === 'calendar' ? 'active' : ''}" data-nav="calendar">Calendário</button>
      <button class="sb-subitem ${currentRoute === 'notes' ? 'active' : ''}" data-nav="notes">Anotações</button>
      <button class="sb-subitem ${currentRoute === 'resources' ? 'active' : ''}" data-nav="resources">Recursos</button>
      <button class="sb-subitem ${currentRoute === 'holidays' ? 'active' : ''}" data-nav="holidays">Feriados e férias</button>
    </div>

    <button class="sb-item ${currentRoute === 'settings' ? 'active' : ''}" data-nav="settings">
      <span class="sb-icon">${ICONS.settingsColor}</span>
      <span>Configuração</span>
    </button>
  `;

  els.sidebarNav.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => {
      setSidebarOpen(false);
      navigate(btn.dataset.nav);
    });
  });

  els.sidebarNav.querySelectorAll('[data-nav-group]').forEach(btn => {
    btn.addEventListener('click', () => {
      setSidebarOpen(false);
      navigate('group', { groupId: btn.dataset.navGroup, mode: 'tabs' });
    });
  });

  els.sidebarNav.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.toggle;
      sidebarExpanded[k] = !sidebarExpanded[k];
      renderSidebar();
    });
  });
}

function createContext() {
  return {
    get state() { return vault.state; },
    vault,
    routeParams: currentParams,
    get searchQuery() { return searchQuery; },
    uiCache,
    navigate,
    rerender: renderCurrentRoute,
    refreshSidebar: renderSidebar,
    save: () => vault.scheduleSave(),
    toast,
    openModal,
    closeModal,
    openPopoverMenu,
    openPopoverHtml,
    closePopover,
    setHeaderMoreMenu,
    setGroupHeader
  };
}

function navigate(route, params = {}) {
  closePopover();
  currentRoute = route;
  currentParams = params;
  if (route !== 'group') searchQuery = '';
  renderSidebar();
  renderCurrentRoute();
}

function renderCurrentRoute() {
  if (!vault.state) return;
  resetDefaultHeader();
  const ctx = createContext();

  switch (currentRoute) {
    case 'today': renderTodayView(els.main, ctx); break;
    case 'groups': renderGroupsView(els.main, ctx); break;
    case 'group': renderGroupView(els.main, ctx); break;
    case 'planning': renderPlanningView(els.main, ctx); break;
    case 'scheduler': renderSchedulerView(els.main, ctx); break;
    case 'calendar': renderCalendarView(els.main, ctx); break;
    case 'settings': renderSettingsView(els.main, ctx); break;
    case 'holidays': renderHolidaysView(els.main, ctx); break;
    case 'marktypes': renderMarkTypesView(els.main, ctx); break;
    case 'rubrics': renderRubricsView(els.main, ctx); break;
    case 'notes': renderGlobalNotesView(els.main, ctx); break;
    case 'resources': renderGlobalResourcesView(els.main, ctx); break;
    default: renderTodayView(els.main, ctx);
  }
}

// Lock / Unlock Flow
async function showLockScreen() {
  els.appShell.classList.add('hidden');
  els.lockScreen.classList.remove('hidden');
  els.lockError.classList.add('hidden');
  els.lockPassword.value = '';
  els.lockConfirm.value = '';

  const info = await vault.checkInitialStatus();
  const hasAnyVault = info.hasLocal || info.hasRemote;
  isSetupMode = !hasAnyVault;

  if (isSetupMode) {
    els.lockHeading.textContent = 'Criar Palavra-passe do Caderno';
    els.lockSubtitle.textContent = 'Os teus dados ficam encriptados (AES-256) e funcionam online e offline no iPad.';
    els.lockConfirmWrap.classList.remove('hidden');
    els.lockConfirm.required = true;
    els.lockSubmit.textContent = 'Criar e entrar';
  } else {
    els.lockHeading.textContent = 'Aceder ao Caderno';
    els.lockSubtitle.textContent = info.hasRemote
      ? 'Cofre sincronizado encontrado. Introduz a tua palavra-passe.'
      : 'Cofre local encriptado encontrado neste dispositivo.';
    els.lockConfirmWrap.classList.add('hidden');
    els.lockConfirm.required = false;
    els.lockSubmit.textContent = 'Desbloquear';
  }

  const badgeParts = [];
  badgeParts.push(navigator.onLine ? '● Online' : '● Modo Offline');
  if (info.cloudAvailable) badgeParts.push('Nuvem ativa');
  else if (info.hasLocal) badgeParts.push('Armazenamento local');
  els.lockModeBadge.textContent = badgeParts.join(' · ');

  // Auto-unlock if user kept password in current session
  const sessionPwd = vault.getSavedSessionPassword();
  if (sessionPwd && hasAnyVault) {
    try {
      await vault.unlockVault(sessionPwd, true);
      enterApp();
      return;
    } catch {
      vault.setSavedSessionPassword(null, false);
    }
  }

  setTimeout(() => els.lockPassword.focus(), 60);
}

function enterApp() {
  els.lockScreen.classList.add('hidden');
  els.appShell.classList.remove('hidden');
  navigate('today');
}

els.togglePwdVis.addEventListener('click', () => {
  const isPwd = els.lockPassword.type === 'password';
  els.lockPassword.type = isPwd ? 'text' : 'password';
  els.lockConfirm.type = isPwd ? 'text' : 'password';
});

els.lockForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.lockError.classList.add('hidden');
  const pwd = els.lockPassword.value;
  const remember = els.lockRemember.checked;

  if (pwd.length < 4) {
    els.lockError.textContent = 'Usa pelo menos 4 caracteres.';
    els.lockError.classList.remove('hidden');
    return;
  }

  els.lockSubmit.disabled = true;
  els.lockSubmit.textContent = 'A desencriptar...';

  try {
    if (isSetupMode) {
      if (pwd !== els.lockConfirm.value) {
        throw new Error('As palavras-passe não coincidem.');
      }
      await vault.createNewVault(pwd, remember);
    } else {
      await vault.unlockVault(pwd, remember);
    }
    enterApp();
  } catch (err) {
    els.lockError.textContent = err.message || 'Erro ao abrir cofre.';
    els.lockError.classList.remove('hidden');
    els.lockSubmit.textContent = isSetupMode ? 'Criar e entrar' : 'Desbloquear';
  } finally {
    els.lockSubmit.disabled = false;
  }
});

// Import backup directly from lock screen
els.lockImportBtn.addEventListener('click', () => els.lockImportFile.click());
els.lockImportFile.addEventListener('change', async () => {
  const f = els.lockImportFile.files?.[0];
  if (!f) return;
  const text = await f.text();
  const pwd = prompt('Introduz a palavra-passe da cópia encriptada:');
  if (!pwd) return;
  try {
    await vault.importEncryptedBackup(text, pwd);
    enterApp();
    toast('Cópia encriptada restaurada!');
  } catch (err) {
    els.lockError.textContent = err.message || 'Não foi possível restaurar o ficheiro.';
    els.lockError.classList.remove('hidden');
  }
});

// Register PWA Service Worker for full iPad offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(() => {
      els.sidebarPwaStatus.textContent = 'Cache offline ativa · Pronto para iPad';
    }).catch(() => {
      els.sidebarPwaStatus.textContent = 'Armazenamento local ativo';
    });
  });
}

// Boot
showLockScreen();
