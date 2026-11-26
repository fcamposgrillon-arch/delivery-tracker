const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const store = require('./store');
const credentials = require('./credentials');
const gmailSync = require('./gmail-sync');

let tray = null;
let win = null;
let syncTimer = null;
const AUTO_SYNC_INTERVAL_MS = 10 * 60 * 1000;

function createWindow() {
  win = new BrowserWindow({
    width: 400,
    height: 640,
    show: false,
    frame: false,
    resizable: false,
    fullscreenable: false,
    transparent: true,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('blur', () => {
    if (win && !win.webContents.isDevToolsOpened()) win.hide();
  });
}

function positionWindow() {
  const trayBounds = tray.getBounds();
  const { workArea } = screen.getDisplayNearestPoint({ x: trayBounds.x, y: trayBounds.y });
  const { width: winWidth, height: winHeight } = win.getBounds();

  let x = Math.round(trayBounds.x + trayBounds.width / 2 - winWidth / 2);
  let y = Math.round(trayBounds.y + trayBounds.height + 6);

  if (trayBounds.width === 0 && trayBounds.height === 0) {
    x = workArea.x + workArea.width - winWidth - 16;
    y = workArea.y + 16;
  }

  x = Math.min(Math.max(x, workArea.x), workArea.x + workArea.width - winWidth);
  if (y + winHeight > workArea.y + workArea.height) {
    y = Math.max(workArea.y, trayBounds.y - winHeight - 6);
  }

  win.setPosition(x, y, false);
}

function toggleWindow() {
  if (!win) return;
  if (win.isVisible()) {
    win.hide();
  } else {
    positionWindow();
    win.show();
    win.focus();
  }
}

function getSinceDate(lastSyncAt) {
  const d = new Date();
  if (!lastSyncAt) {
    d.setDate(d.getDate() - 30);
  } else {
    const last = new Date(lastSyncAt);
    last.setDate(last.getDate() - 2);
    return last;
  }
  return d;
}

// PedidoYa's confirmation email only says "being prepared" - there's no
// "delivered" email to parse - so once an imported order is old enough that
// it's almost certainly arrived, treat it as delivered by default.
const ASSUME_DELIVERED_AFTER_MS = 3 * 60 * 60 * 1000;

// If a manually-logged order matches an incoming email this closely (same
// restaurant + cost, placed within this window), treat it as the same
// order instead of creating a duplicate.
const MANUAL_MATCH_WINDOW_MS = 3 * 60 * 60 * 1000;

function estadoForAge(horaPedido) {
  const age = Date.now() - new Date(horaPedido).getTime();
  return age > ASSUME_DELIVERED_AFTER_MS ? 'entregado' : 'en_camino';
}

function reconcileGmailOrders() {
  store.getAll().forEach((o) => {
    if (o.origen === 'gmail' && o.estado === 'en_camino' && estadoForAge(o.horaPedido) === 'entregado') {
      store.update(o.id, { estado: 'entregado' });
    }
  });
}

async function syncGmail() {
  const creds = credentials.load();
  if (!creds) return { ok: false, error: 'No hay una cuenta de Gmail conectada.' };

  const sinceDate = getSinceDate(creds.lastSyncAt);
  const knownMessageIds = store.getImportedEmailIds();

  try {
    const found = await gmailSync.fetchPedidoYaOrders(
      { email: creds.email, appPassword: creds.appPassword },
      { sinceDate, knownMessageIds }
    );
    let importedCount = 0;
    found.forEach((o) => {
      const existing = store.findUnlinkedMatch(o.restaurante, o.costo, o.horaPedido, MANUAL_MATCH_WINDOW_MS);
      if (existing) {
        // Already logged by hand - just link the email so it's never re-imported.
        store.update(existing.id, { emailMessageId: o.messageId });
        return;
      }
      store.add({
        restaurante: o.restaurante,
        plataforma: 'PedidoYa',
        costo: o.costo,
        estado: estadoForAge(o.horaPedido),
        horaPedido: o.horaPedido,
        origen: 'gmail',
        emailMessageId: o.messageId,
      });
      importedCount += 1;
    });
    reconcileGmailOrders();
    credentials.setLastSyncAt(new Date().toISOString());
    if (win) win.webContents.send('gmail:synced', { imported: importedCount });
    return { ok: true, imported: importedCount };
  } catch (e) {
    console.error('Error sincronizando Gmail:', e);
    return { ok: false, error: e.message || String(e) };
  }
}

function startAutoSync() {
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(() => {
    if (credentials.hasCredentials()) syncGmail();
  }, AUTO_SYNC_INTERVAL_MS);
}

app.whenReady().then(() => {
  createWindow();

  const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
  let trayIcon = nativeImage.createFromPath(iconPath);
  if (!trayIcon.isEmpty()) trayIcon = trayIcon.resize({ width: 22, height: 22 });
  tray = new Tray(trayIcon);
  tray.setToolTip('Delivery Tracker');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Mostrar / Ocultar', click: toggleWindow },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() },
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('click', toggleWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  startAutoSync();
  if (credentials.hasCredentials()) {
    setTimeout(() => syncGmail(), 5000);
  }
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});

ipcMain.handle('orders:getAll', () => store.getAll());
ipcMain.handle('orders:add', (_e, order) => store.add(order));
ipcMain.handle('orders:update', (_e, id, patch) => store.update(id, patch));
ipcMain.handle('orders:delete', (_e, id) => store.remove(id));
ipcMain.handle('widget:hide', () => {
  if (win) win.hide();
});

ipcMain.handle('gmail:getStatus', () => {
  const creds = credentials.load();
  return {
    connected: !!creds,
    email: creds ? creds.email : null,
    lastSyncAt: creds ? creds.lastSyncAt : null,
    encryptionAvailable: credentials.isEncryptionAvailable(),
  };
});

ipcMain.handle('gmail:connect', async (_e, { email, appPassword }) => {
  try {
    await gmailSync.testConnection({ email, appPassword });
  } catch (e) {
    return { ok: false, error: 'No se pudo conectar: ' + (e.message || String(e)) };
  }
  try {
    credentials.save(email, appPassword);
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
  const result = await syncGmail();
  return { ok: true, imported: result.imported || 0 };
});

ipcMain.handle('gmail:disconnect', () => {
  credentials.clear();
  return { ok: true };
});

ipcMain.handle('gmail:syncNow', () => syncGmail());
