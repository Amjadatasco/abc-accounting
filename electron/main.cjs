const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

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
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: 'ABC المحاسب - إدارة المطبعة والحسابات',
    icon: path.join(__dirname, '../public/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      webSecurity: true
    },
    autoHideMenuBar: true
  });

  // Load production build or dev server
  const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');
  const distPath = path.join(__dirname, '../dist/index.html');

  if (isDev && !fs.existsSync(distPath)) {
    mainWindow.loadURL('http://localhost:5173');
  } else if (fs.existsSync(distPath)) {
    mainWindow.loadFile(distPath);
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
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

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
