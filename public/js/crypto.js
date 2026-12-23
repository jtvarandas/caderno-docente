// Web Crypto API module: PBKDF2-SHA256 + AES-256-GCM
// Separates authentication hash (sent to sync server) from encryption key (never leaves device!)

const PBKDF2_ITERATIONS = 150000;
const AUTH_SALT_PREFIX = 'caderno-docente-auth-v1:';
const ENC_SALT_BYTES = 16;
const IV_BYTES = 12;

function toBase64(bytes) {
  let binary = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary);
}

function fromBase64(str) {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function importPasswordKey(password) {
  const enc = new TextEncoder();
  return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
}

export async function deriveAuthHash(password) {
  const baseKey = await importPasswordKey(password);
  const salt = new TextEncoder().encode(AUTH_SALT_PREFIX + 'verifier');
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    256
  );
  return toBase64(new Uint8Array(bits));
}

async function deriveAesKey(password, saltBytes) {
  const baseKey = await importPasswordKey(password);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVault(dataObj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(ENC_SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveAesKey(password, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(dataObj));
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    v: 1,
    alg: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iter: PBKDF2_ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipherBuf))
  };
}

export async function decryptVault(envelope, password) {
  if (!envelope || !envelope.salt || !envelope.iv || !envelope.ct) {
    throw new Error('Formato de cofre encriptado inválido.');
  }
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ct = fromBase64(envelope.ct);
  const key = await deriveAesKey(password, salt);
  try {
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    const json = new TextDecoder().decode(plainBuf);
    return JSON.parse(json);
  } catch {
    throw new Error('Palavra-passe incorreta ou dados corrompidos.');
  }
}
