const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const store = require('./store');

let tray = null;
let win = null;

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

app.whenReady().then(() => {
  createWindow();

  const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
  let trayIcon = nativeImage.createFromPath(iconPath);
  if (!trayIcon.isEmpty()) trayIcon = trayIcon.resize({ width: 22, height: 22 });
  tray = new Tray(trayIcon);
  tray.setToolTip('Delivery Tracker');

  // On several Linux desktop environments (GNOME's AppIndicator, etc.) a left
  // click always opens the context menu instead of firing 'click', so the
  // menu item is the reliable way to toggle the widget on any DE.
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
