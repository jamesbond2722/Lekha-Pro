/**
 * Cloud & External Drive Backup Mirroring Helper
 *
 * Facilitates safe, offline-first duplication of `.lekhabak` backups to
 * local synced cloud folders (Google Drive, OneDrive, Dropbox) or external USB drives.
 */

import * as fs from 'fs';
import * as path from 'path';

export interface CloudSyncConfig {
  targetFolder: string;
  enabled: boolean;
  maxBackupsToKeep?: number;
}

export interface MirrorResult {
  success: boolean;
  copiedPath?: string;
  error?: string;
  retainedCount: number;
}

/**
 * Validates whether the designated sync folder exists and is writable.
 */
export function validateSyncFolder(folderPath: string): { valid: boolean; error?: string } {
  try {
    if (!fs.existsSync(folderPath)) {
      return { valid: false, error: 'Destination folder does not exist' };
    }
    const stat = fs.statSync(folderPath);
    if (!stat.isDirectory()) {
      return { valid: false, error: 'Target path is not a directory' };
    }
    // Test write permission with a temp test probe
    const testFile = path.join(folderPath, `.lekha_probe_${Date.now()}`);
    fs.writeFileSync(testFile, 'probe');
    fs.unlinkSync(testFile);
    return { valid: true };
  } catch (err: any) {
    return { valid: false, error: err.message || 'Folder not accessible' };
  }
}

/**
 * Mirrors a .lekhabak backup file to an external or cloud-synced folder,
 * and maintains the configured retention policy (default latest 30 backups).
 */
export function mirrorBackupToFolder(
  sourceBackupPath: string,
  config: CloudSyncConfig
): MirrorResult {
  if (!config.enabled || !config.targetFolder) {
    return { success: false, error: 'Cloud sync is disabled or folder not configured', retainedCount: 0 };
  }

  try {
    if (!fs.existsSync(sourceBackupPath)) {
      return { success: false, error: 'Source backup file does not exist', retainedCount: 0 };
    }

    if (!fs.existsSync(config.targetFolder)) {
      fs.mkdirSync(config.targetFolder, { recursive: true });
    }

    const fileName = path.basename(sourceBackupPath);
    const destinationPath = path.join(config.targetFolder, fileName);

    // Copy file
    fs.copyFileSync(sourceBackupPath, destinationPath);

    // Apply retention policy
    const maxKeep = config.maxBackupsToKeep ?? 30;
    const remainingFiles = pruneOldBackups(config.targetFolder, maxKeep);

    return {
      success: true,
      copiedPath: destinationPath,
      retainedCount: remainingFiles,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to mirror backup',
      retainedCount: 0,
    };
  }
}

/**
 * Keeps only the latest N .lekhabak files in the destination directory
 */
function pruneOldBackups(folder: string, maxKeep: number): number {
  try {
    const files = fs
      .readdirSync(folder)
      .filter((f) => f.endsWith('.lekhabak'))
      .map((f) => {
        const fullPath = path.join(folder, f);
        return {
          path: fullPath,
          mtime: fs.statSync(fullPath).mtimeMs,
        };
      })
      .sort((a, b) => b.mtime - a.mtime); // Newest first

    if (files.length > maxKeep) {
      const toDelete = files.slice(maxKeep);
      for (const item of toDelete) {
        try {
          fs.unlinkSync(item.path);
        } catch {
          // Ignore unlink errors during cleanup
        }
      }
    }

    return Math.min(files.length, maxKeep);
  } catch {
    return 0;
  }
}
