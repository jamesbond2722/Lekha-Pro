/**
 * LekhaPro: Frontend Backup & Restore Service
 * Interacts with SQLite backup engine over IPC via window.electronAPI.executeQuery
 * Rule: Strictly < 300 lines.
 */

import type {
  BackupResult,
  RestoreResult,
  AutoBackupStatus
} from '../../electron/engine/backup/types';

async function executeQuery<T>(name: string, params?: any): Promise<T> {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.executeQuery) {
    return (window as any).electronAPI.executeQuery(name, params);
  }
  throw new Error('Electron API not available');
}

export const backupService = {
  /**
   * Performs an atomic online backup of the company database into a .lekhabak file.
   */
  async createBackup(options: {
    companyFilePath: string;
    destinationDir: string;
    companyName?: string;
  }): Promise<BackupResult> {
    return executeQuery('backup:create', options);
  },

  /**
   * Restores a company database from a .lekhabak package.
   * Verifies SHA-256 and SQLite integrity, and keeps a timestamped safety copy before replacing.
   */
  async restoreBackup(options: {
    backupFilePath: string;
    targetCompanyFilePath: string;
  }): Promise<RestoreResult> {
    return executeQuery('backup:restore', options);
  },

  /**
   * Retrieves auto-backup status including last backup time, total count, and 7-day warning alert.
   */
  async getAutoBackupStatus(destinationDir: string): Promise<AutoBackupStatus> {
    return executeQuery('backup:getStatus', { destinationDir });
  },

  /**
   * Lists all existing .lekhabak backups in the destination directory, newest first.
   */
  async listBackups(destinationDir: string): Promise<{
    fileName: string;
    filePath: string;
    fileSizeBytes: number;
    createdAt: string;
  }[]> {
    return executeQuery('backup:list', { destinationDir });
  },

  /**
   * Prunes older backups beyond the retention limit (e.g. keeping the last 30).
   */
  async pruneBackups(destinationDir: string, maxRetain: number = 30): Promise<number> {
    return executeQuery('backup:prune', { destinationDir, maxRetain });
  }
};
