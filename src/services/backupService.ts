import type {
  BackupResult,
  RestoreResult,
  AutoBackupStatus
} from '../../electron/engine/backup/types';
import type { EnsureFreshBackupResult } from '../../electron/engine/backup/ensureFreshBackup';
import { BACKUP_CHANGED_EVENT } from '../components/layout/BackupSafetyLight';
import { requireDbBridge } from './dbBridge';

function unwrap<T>(res: { success?: boolean; data?: T; error?: string }, fallbackMsg: string): T {
  if (!res || res.success === false) {
    throw new Error(res?.error || fallbackMsg);
  }
  return res.data as T;
}

export const backupService = {
  async createBackup(options: {
    companyFilePath: string;
    destinationDir: string;
    companyName?: string;
  }): Promise<BackupResult> {
    const db = requireDbBridge();
    const res = await db.backup.create(options);
    const data = unwrap<BackupResult>(res, 'Backup creation failed.');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(BACKUP_CHANGED_EVENT, { detail: { createdAt: data?.manifest?.createdAt } })
      );
    }
    return data;
  },

  async ensureFreshBackup(options: {
    reason: string;
    force?: boolean;
    maxAgeHours?: number;
    destinationDir?: string;
    companyName?: string;
  }): Promise<EnsureFreshBackupResult> {
    const db = requireDbBridge();
    if (!db.backup?.ensureFresh) {
      throw new Error('Fresh backup gate requires LekhaPro desktop.');
    }
    const res = await db.backup.ensureFresh(options);
    const data = unwrap<EnsureFreshBackupResult>(res, 'Safety backup check failed.');
    if (data.created && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(BACKUP_CHANGED_EVENT, { detail: { createdAt: data.createdAt } })
      );
    }
    return data;
  },

  async restoreBackup(options: {
    backupFilePath: string;
    targetCompanyFilePath: string;
  }): Promise<RestoreResult> {
    const db = requireDbBridge();
    const res = await db.backup.restore(options);
    return unwrap<RestoreResult>(res, 'Backup restore failed.');
  },

  async getAutoBackupStatus(destinationDir: string): Promise<AutoBackupStatus> {
    const db = requireDbBridge();
    const res = await db.backup.getStatus({ destinationDir });
    return unwrap<AutoBackupStatus>(res, 'Could not check backup status.');
  },

  async listBackups(destinationDir: string): Promise<{
    fileName: string;
    filePath: string;
    fileSizeBytes: number;
    createdAt: string;
  }[]> {
    const db = requireDbBridge();
    const res = await db.backup.list({ destinationDir });
    return unwrap(res, 'Could not list backup archives.');
  },

  async pruneBackups(destinationDir: string, maxRetain: number = 30): Promise<number> {
    const db = requireDbBridge();
    const res = await db.backup.prune({ destinationDir, maxRetain });
    return unwrap<number>(res, 'Could not prune older backups.');
  },

  async getDefaultDir(): Promise<string> {
    const db = requireDbBridge();
    if (!db.backup?.getDefaultDir) return 'Documents/LekhaPro/backups';
    const res = await db.backup.getDefaultDir();
    return unwrap<string>(res, 'Could not determine backup folder.');
  },

  async chooseFolder(): Promise<string | null> {
    const db = requireDbBridge();
    if (!db.backup?.chooseFolder) return null;
    const res = await db.backup.chooseFolder();
    if (res?.canceled) return null;
    return unwrap<string>(res, 'Could not select backup folder.');
  },

  async resetFolder(): Promise<string> {
    const db = requireDbBridge();
    if (!db.backup?.resetFolder) return 'Documents/LekhaPro/backups';
    const res = await db.backup.resetFolder();
    return unwrap<string>(res, 'Could not reset backup folder.');
  },

  async chooseRestoreFile(): Promise<string | null> {
    const db = requireDbBridge();
    if (!db.backup?.chooseRestoreFile) return null;
    const res = await db.backup.chooseRestoreFile();
    if (res?.canceled) return null;
    return unwrap<string>(res, 'Could not select backup file.');
  },

  async exportAuditorPack(options?: {
    companyName?: string;
    fromDate?: string;
    toDate?: string;
    outputPath?: string;
  }): Promise<{
    filePath: string;
    fileCount: number;
    sizeBytes: number;
    filesIncluded: string[];
    editLogValid: boolean;
    tbBalanced: boolean;
  } | null> {
    const db = requireDbBridge();
    if (!db.backup?.exportAuditorPack) throw new Error('CA / Auditor Pack export requires LekhaPro desktop.');
    const res = await db.backup.exportAuditorPack(options);
    if (res?.canceled) return null;
    return unwrap(res, 'CA / Auditor Pack export failed.');
  },

  async getCloudMirror(): Promise<{
    folderPath: string;
    detectedFolders: Array<{ provider: string; folderPath: string }>;
  }> {
    const db = requireDbBridge();
    if (!db.backup?.getCloudMirror) return { folderPath: '', detectedFolders: [] };
    const res = await db.backup.getCloudMirror();
    return unwrap(res, 'Could not read cloud mirror settings.');
  },

  async chooseCloudMirror(folderPath?: string): Promise<string | null> {
    const db = requireDbBridge();
    if (!db.backup?.chooseCloudMirror) return null;
    const res = await db.backup.chooseCloudMirror(folderPath ? { folderPath } : undefined);
    if (res?.canceled) return null;
    return unwrap<string>(res, 'Could not set cloud mirror folder.');
  },

  async clearCloudMirror(): Promise<void> {
    const db = requireDbBridge();
    if (!db.backup?.clearCloudMirror) return;
    const res = await db.backup.clearCloudMirror();
    unwrap(res, 'Could not clear cloud mirror folder.');
  },

  async mirrorNow(): Promise<{ sourcePath: string; copiedPath?: string }> {
    const db = requireDbBridge();
    if (!db.backup?.mirrorNow) throw new Error('Cloud mirroring requires LekhaPro desktop.');
    const res = await db.backup.mirrorNow();
    return unwrap(res, 'Could not mirror backup to cloud folder.');
  }
};
