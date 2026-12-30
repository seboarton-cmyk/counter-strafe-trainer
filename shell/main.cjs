const { app, BrowserWindow, Menu, screen, ipcMain, net, shell } = require('electron');
const path = require('path');
const makeUpdater = require('./updater.cjs');
const REPO = 'seboarton-cmyk/counter-strafe-trainer', APP = path.join(__dirname, '..', 'app');
const BASE = (!app.isPackaged && process.env.CST_UPDATE_URL) || `https://raw.githubusercontent.com/${REPO}/main/`;
async function get(url) {
  const r = await net.fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
// Mouse counts must reach the page unscaled, so the sensitivity matches. The page sizes its own text.
app.commandLine.appendSwitch('force-device-scale-factor', '1');
if (!app.requestSingleInstanceLock()) app.quit();
let win, up, timer;
// If an updated page doesn't start, go back to the version that came with the installer.
function show() {
  clearTimeout(timer);
  const c = up.current();
  if (c.dir !== APP) timer = setTimeout(() => { up.revert(); show(); }, 15000);
  win.loadFile(path.join(c.dir, 'index.html'));
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  up = makeUpdater({ builtin: APP, store: path.join(app.getPath('userData'), 'updates'), base: BASE, get });
  ipcMain.handle('version', () => up.current().version);
  ipcMain.handle('check', () => up.check().catch(() => ({ state: 'failed' })));
  ipcMain.handle('install', async () => { try { await up.install(); } catch { return false; } setImmediate(show); return true; });
  ipcMain.handle('download', () => shell.openExternal(`https://github.com/${REPO}/tree/main/download`));
  ipcMain.on('ready', () => clearTimeout(timer));
  Menu.setApplicationMenu(null);
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1600, width), height: Math.min(900, height), minWidth: 900, minHeight: 560,
    fullscreen: !process.env.CST_WINDOWED, backgroundColor: '#d9b98c', title: 'Counter Strafe Trainer',
    icon: path.join(APP, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  show();
});
app.on('window-all-closed', () => app.quit());
