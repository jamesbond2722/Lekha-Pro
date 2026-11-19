import { 
  FullBackupData, 
  Company, 
  Ledger, 
  StockItem, 
  Voucher, 
  PluginSettings, 
  AuditLog, 
  AccountGroup, 
  Unit 
} from '../types';
import { getInitialBackupData } from './seedData';
import { generateId } from '../utils/formatters';

const STORAGE_KEY = 'lekhapro_database_v1';
const DB_NAME = 'LekhaPro_DB';
const DB_VERSION = 1;
const STORE_NAME = 'app_data';

// Synchronous fast local storage loader
export function loadDataSync(): FullBackupData {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.companies && parsed.companies.length > 0) {
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn('LocalStorage read error:', err);
  }
  const initial = getInitialBackupData();
  saveDataSync(initial);
  return initial;
}

export function saveDataSync(data: FullBackupData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch (err) {
    console.warn('LocalStorage save error:', err);
  }
}

// Native IndexedDB helper with strict timeout (prevents hanging in Electron file:// protocol)
class OfflineStore {
  private dbPromise: Promise<IDBDatabase | null>;

  constructor() {
    this.dbPromise = this.initIndexedDBWithTimeout();
  }

  private initIndexedDBWithTimeout(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      let resolved = false;
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          // Fall back gracefully after 200ms
          resolve(null);
        }
      }, 200);

      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        request.onsuccess = () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            resolve(request.result);
          }
        };
        request.onerror = () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            resolve(null);
          }
        };
      } catch {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          resolve(null);
        }
      }
    });
  }

  async get<T>(key: string): Promise<T | null> {
    // Check localStorage first for instant response
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {
      // Continue to IndexedDB
    }

    const db = await this.dbPromise;
    if (db) {
      try {
        return await new Promise<T | null>((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => resolve(null);
        });
      } catch {
        return null;
      }
    }

    return null;
  }

  async set<T>(key: string, value: T): Promise<void> {
    // Save to LocalStorage immediately
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn('LocalStorage write warning:', err);
    }

    const db = await this.dbPromise;
    if (db) {
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.put(value, key);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      } catch (err) {
        console.warn('IndexedDB write error:', err);
      }
    }
  }
}

export const offlineStore = new OfflineStore();

/**
 * Loads entire application data from storage or seeds demo company on first run
 */
export async function loadApplicationData(): Promise<FullBackupData> {
  const syncData = loadDataSync();
  // Try indexedDB in background
  try {
    const idbData = await offlineStore.get<FullBackupData>(STORAGE_KEY);
    if (idbData && idbData.companies && idbData.companies.length > 0) {
      return idbData;
    }
  } catch {
    // fallback
  }
  return syncData;
}

/**
 * Saves entire state to storage
 */
export async function saveApplicationData(data: FullBackupData): Promise<void> {
  saveDataSync(data);
  await offlineStore.set(STORAGE_KEY, data);
}

/**
 * 1-Click Backup: Downloads all data as a single structured JSON file
 */
export function exportBackupFile(data: FullBackupData): void {
  const activeCompany = data.companies[0]?.name || 'Company';
  const safeName = activeCompany.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `LekhaPro_Backup_${safeName}_${dateStr}.json`;

  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 1-Click Restore: Uploads and parses JSON file with structural validation
 */
export async function importBackupFile(file: File): Promise<FullBackupData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text) as FullBackupData;

        // Validation
        if (!parsed.companies || !Array.isArray(parsed.companies)) {
          throw new Error('Invalid backup file: Missing company records');
        }
        if (!parsed.ledgers || !Array.isArray(parsed.ledgers)) {
          throw new Error('Invalid backup file: Missing ledgers');
        }
        if (!parsed.vouchers || !Array.isArray(parsed.vouchers)) {
          throw new Error('Invalid backup file: Missing vouchers');
        }

        parsed.auditLogs = parsed.auditLogs || [];
        parsed.auditLogs.unshift({
          id: generateId('log_restore'),
          companyId: parsed.companies[0]?.id || 'unknown',
          timestamp: new Date().toISOString(),
          action: 'RESTORE',
          entityType: 'SYSTEM',
          entityName: file.name,
          details: `Restored ${parsed.vouchers.length} vouchers, ${parsed.ledgers.length} ledgers from backup file.`
        });

        await saveApplicationData(parsed);
        resolve(parsed);
      } catch (err: any) {
        reject(new Error(err.message || 'Failed to parse backup JSON file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file from disk'));
    reader.readAsText(file);
  });
}

/**
 * Resets database back to default demo company
 */
export async function resetDatabaseToDemo(): Promise<FullBackupData> {
  const initial = getInitialBackupData();
  await saveApplicationData(initial);
  return initial;
}
