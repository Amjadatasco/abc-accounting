const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

// Apply Chromium flags before app is ready to fix GPU process crashes on some Windows systems
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-setuid-sandbox');
// Workaround for Windows Defender / Job Object killing the renderer process
app.commandLine.appendSwitch('disable-features', 'OutOfBlinkCors');

const logFile = path.join(app.getPath('userData'), 'main_debug.log');
function debugLog(msg) {
  try {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`);
  } catch (e) {}
}

debugLog('App starting. Executable: ' + process.execPath);

// Single instance lock - prevent duplicate processes
const gotTheLock = app.requestSingleInstanceLock();
debugLog('Single instance lock acquired: ' + gotTheLock);

if (!gotTheLock) {
  debugLog('Did not get single instance lock, quitting.');
  app.quit();
} else {
  app.on('second-instance', () => {
    debugLog('second-instance triggered');
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getAppIcon() {
  const candidates = [
    path.join(__dirname, '../dist/icon.png'),
    path.join(__dirname, '../public/icon.png'),
    path.join(process.resourcesPath || '', 'icon.png')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function getBackupsDir() {
  const dir = path.join(app.getPath('documents'), 'ABC_Accounting_Backups');
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (e) {
      console.error('Failed to create backups dir', e);
    }
  }
  return dir;
}

function createWindow() {
  debugLog('createWindow called');
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: 'ABC المحاسب - إدارة المطبعة والحسابات',
    icon: getAppIcon(),
    show: false, // Don't show until ready-to-show fires
    backgroundColor: '#f8fafc', // Prevent white flash on load
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      webSecurity: true
    },
    autoHideMenuBar: true
  });

  // Show window gracefully once ready
  mainWindow.once('ready-to-show', () => {
    debugLog('ready-to-show fired, showing window');
    mainWindow.show();
    mainWindow.focus();
    mainWindow.setTitle('ABC المحاسب - إدارة المطبعة والحسابات');
    // Bring to foreground on Windows
    mainWindow.setAlwaysOnTop(true);
    setTimeout(() => mainWindow.setAlwaysOnTop(false), 1500);
  });

  // Load production build or dev server
  const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');
  const distPath = path.join(__dirname, '../dist/index.html');
  debugLog('isDev: ' + isDev + ', distPath: ' + distPath + ', exists: ' + fs.existsSync(distPath));

  if (isDev) {
    debugLog('Loading dev server URL');
    mainWindow.loadURL('http://localhost:5173').catch((err) => {
      debugLog('Dev server failed to load, falling back to distPath: ' + err.message);
      mainWindow.loadFile(distPath);
    });
  } else {
    debugLog('Loading file: ' + distPath);
    mainWindow.loadFile(distPath).catch(err => {
      debugLog('loadFile failed: ' + err.message);
    });
  }

  mainWindow.webContents.on('did-finish-load', () => {
    debugLog('webContents did-finish-load');
  });

  mainWindow.webContents.on('did-fail-load', (e, code, desc) => {
    debugLog(`webContents did-fail-load: ${code} - ${desc}`);
  });

  mainWindow.webContents.on('render-process-gone', (e, details) => {
    debugLog('render-process-gone: ' + JSON.stringify(details));
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    debugLog('mainWindow closed');
    mainWindow = null;
  });
}

// Setup IPC handlers
ipcMain.handle('get-backup-dir', () => {
  return getBackupsDir();
});

ipcMain.handle('open-backup-dir', async () => {
  const dir = getBackupsDir();
  await shell.openPath(dir);
  return true;
});

ipcMain.handle('save-local-backup', async (_, { filename, data }) => {
  try {
    const dir = getBackupsDir();
    const safeName = filename || `abc_backup_${new Date().toISOString().split('T')[0]}.json`;
    const fullPath = path.join(dir, safeName);
    fs.writeFileSync(fullPath, typeof data === 'string' ? data : JSON.stringify(data, null, 2), 'utf-8');
    return { success: true, path: fullPath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('list-local-backups', async () => {
  try {
    const dir = getBackupsDir();
    const files = fs.readdirSync(dir)
      .filter(f => f.endsWith('.json') || f.endsWith('.csv'))
      .map(file => {
        const fullPath = path.join(dir, file);
        const stats = fs.statSync(fullPath);
        return {
          filename: file,
          path: fullPath,
          size: stats.size,
          modifiedAt: stats.mtime.toISOString()
        };
      })
      .sort((a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime());
    return { success: true, files };
  } catch (err) {
    return { success: false, error: err.message, files: [] };
  }
});

ipcMain.handle('read-local-backup', async (_, filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return { success: true, content };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-file-dialog', async (_, { defaultName, content }) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(getBackupsDir(), defaultName || 'backup.json'),
      filters: [{ name: 'JSON Backups', extensions: ['json'] }, { name: 'All Files', extensions: ['*'] }]
    });
    if (canceled || !filePath) return { success: false, canceled: true };
    fs.writeFileSync(filePath, typeof content === 'string' ? content : JSON.stringify(content, null, 2), 'utf-8');
    return { success: true, path: filePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

function parseSpTodaySyriaNewSellRate(html) {
  const sellCard = html.match(/بيع<\/p>\s*<p[^>]*>\s*<span[^>]*>([\d.,]+)<\/span>\s*<span[^>]*>ل\.س جديدة<\/span>/i);
  if (sellCard && sellCard[1]) {
    const val = parseFloat(sellCard[1].replace(/,/g, ''));
    if (!isNaN(val) && val > 0 && val < 2000) return val;
  }
  const rowMatch = html.match(/1(?:<!--\s*-->|\s)*USD<\/td>\s*<td[^>]*>[\d.,]+(?:<!--\s*-->|\s)*ل\.س جديدة<\/td>\s*<td[^>]*>([\d.,]+)(?:<!--\s*-->|\s)*ل\.س جديدة<\/td>/i);
  if (rowMatch && rowMatch[1]) {
    const val = parseFloat(rowMatch[1].replace(/,/g, ''));
    if (!isNaN(val) && val > 0 && val < 2000) return val;
  }
  return null;
}

ipcMain.handle('fetch-syria-sell-rate', async () => {
  try {
    const res = await fetch('https://sp-today.com/currency/us-dollar', {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!res.ok) return { success: false, error: `HTTP ${res.status}` };
    const html = await res.text();
    const rate = parseSpTodaySyriaNewSellRate(html);
    if (!rate) return { success: false, error: 'تعذر قراءة سعر المبيع بالليرة الجديدة من الموقع' };
    return { success: true, rate };
  } catch (err) {
    return { success: false, error: err.message || 'تعذر الاتصال بالموقع' };
  }
});

app.whenReady().then(() => {
  debugLog('app.whenReady resolved');
  createWindow();

  app.on('activate', () => {
    debugLog('app activate');
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  debugLog('window-all-closed event fired');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
