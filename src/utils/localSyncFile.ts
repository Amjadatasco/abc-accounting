// Utility to save & overwrite a single dedicated local sync file on the computer
// Uses Electron IPC in the Desktop App, or File System Access API (persisted in IndexedDB) in browsers.

const SYNC_FILENAME = 'ABC_Accounting_Live_Sync.json';
const IDB_DB_NAME = 'abc_accounting_sync_db';
const IDB_STORE_NAME = 'handles';
const IDB_HANDLE_KEY = 'live_sync_file_handle';

function openHandleDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE_NAME)) {
        req.result.createObjectStore(IDB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getSavedFileHandle(): Promise<any | null> {
  try {
    const db = await openHandleDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const req = tx.objectStore(IDB_STORE_NAME).get(IDB_HANDLE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function saveFileHandle(handle: any): Promise<void> {
  try {
    const db = await openHandleDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).put(handle, IDB_HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB persistence errors
  }
}

function triggerFallbackDownload(jsonContent: string) {
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = SYNC_FILENAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function saveLiveSyncFileToComputer(
  jsonContent: string
): Promise<{ success: boolean; location: string }> {
  // 1. Desktop App (Electron): directly overwrite Documents/ABC_Accounting_Backups/ABC_Accounting_Live_Sync.json
  const electronAPI = (window as any).electronAPI;
  if (electronAPI?.isElectron && electronAPI?.saveLocalBackup) {
    const res = await electronAPI.saveLocalBackup(SYNC_FILENAME, jsonContent);
    if (res?.success) {
      return { success: true, location: res.path || SYNC_FILENAME };
    }
  }

  // 2. Browser File System Access API: update the exact same chosen file on every sync click
  const w = window as any;
  if (typeof w.showSaveFilePicker === 'function') {
    try {
      let handle = await getSavedFileHandle();
      if (handle) {
        let perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted') {
          perm = await handle.requestPermission({ mode: 'readwrite' });
        }
        if (perm !== 'granted') {
          handle = null;
        }
      }

      if (!handle) {
        handle = await w.showSaveFilePicker({
          suggestedName: SYNC_FILENAME,
          types: [
            {
              description: 'ABC Accounting Live Backup (JSON)',
              accept: { 'application/json': ['.json'] },
            },
          ],
        });
        await saveFileHandle(handle);
      }

      const writable = await handle.createWritable();
      await writable.write(jsonContent);
      await writable.close();
      return { success: true, location: handle.name || SYNC_FILENAME };
    } catch (err: any) {
      // If user explicitly cancelled picker, do not force fallback download
      if (err?.name === 'AbortError') {
        return { success: false, location: '' };
      }
    }
  }

  // 3. Fallback for browsers without File System Access API
  triggerFallbackDownload(jsonContent);
  return { success: true, location: SYNC_FILENAME };
}
