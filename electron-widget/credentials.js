const fs = require('fs');
const path = require('path');
const { app, safeStorage } = require('electron');

function getFilePath() {
  return path.join(app.getPath('userData'), 'gmail-credentials.json');
}

function isEncryptionAvailable() {
  return safeStorage.isEncryptionAvailable();
}

function save(email, appPassword) {
  if (!isEncryptionAvailable()) {
    throw new Error(
      'Este sistema no tiene un gestor de llaves disponible (gnome-keyring, kwallet, etc.), ' +
      'así que no se puede guardar la contraseña de forma segura. Instalá uno de los dos e intentá de nuevo.'
    );
  }
  const encrypted = safeStorage.encryptString(appPassword);
  const data = { email, encryptedPassword: encrypted.toString('base64'), lastSyncAt: null };
  fs.mkdirSync(path.dirname(getFilePath()), { recursive: true });
  fs.writeFileSync(getFilePath(), JSON.stringify(data), 'utf-8');
}

function readRaw() {
  const file = getFilePath();
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (e) {
    console.error('No se pudo leer gmail-credentials.json:', e);
    return null;
  }
}

function load() {
  const data = readRaw();
  if (!data || !data.email || !data.encryptedPassword) return null;
  if (!isEncryptionAvailable()) return null;
  try {
    const appPassword = safeStorage.decryptString(Buffer.from(data.encryptedPassword, 'base64'));
    return { email: data.email, appPassword, lastSyncAt: data.lastSyncAt || null };
  } catch (e) {
    console.error('No se pudo desencriptar la contraseña:', e);
    return null;
  }
}

function setLastSyncAt(iso) {
  const data = readRaw();
  if (!data) return;
  data.lastSyncAt = iso;
  fs.writeFileSync(getFilePath(), JSON.stringify(data), 'utf-8');
}

function clear() {
  const file = getFilePath();
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

function hasCredentials() {
  return fs.existsSync(getFilePath());
}

module.exports = { isEncryptionAvailable, save, load, clear, hasCredentials, setLastSyncAt };
