const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getBackupDir: () => ipcRenderer.invoke('get-backup-dir'),
  openBackupDir: () => ipcRenderer.invoke('open-backup-dir'),
  saveLocalBackup: (filename, data) => ipcRenderer.invoke('save-local-backup', { filename, data }),
  listLocalBackups: () => ipcRenderer.invoke('list-local-backups'),
  readLocalBackup: (filePath) => ipcRenderer.invoke('read-local-backup', filePath),
  saveFileDialog: (defaultName, content) => ipcRenderer.invoke('save-file-dialog', { defaultName, content }),
  fetchSyriaSellRate: () => ipcRenderer.invoke('fetch-syria-sell-rate')
});
