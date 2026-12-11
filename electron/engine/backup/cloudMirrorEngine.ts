import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { pruneOldBackups } from './autoBackupEngine';

export interface DetectedCloudFolder {
  provider: string;
  folderPath: string;
}

export function detectCommonCloudFolders(homeDir: string = os.homedir()): DetectedCloudFolder[] {
  const candidates: Array<{ provider: string; subpaths: string[] }> = [
    { provider: 'OneDrive', subpaths: ['OneDrive', 'OneDrive - Personal'] },
    { provider: 'Google Drive', subpaths: ['Google Drive', 'My Drive'] },
    { provider: 'Dropbox', subpaths: ['Dropbox'] }
  ];

  const found: DetectedCloudFolder[] = [];
  for (const item of candidates) {
    for (const sub of item.subpaths) {
      const full = path.join(homeDir, sub);
      try {
        if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
          found.push({ provider: item.provider, folderPath: path.join(full, 'LekhaPro Backups') });
          break;
        }
      } catch {
        // Ignore inaccessible system paths
      }
    }
  }
  return found;
}

export function validateCloudMirrorFolder(folderPath: string): { valid: boolean; error?: string } {
  const trimmed = (folderPath || '').trim();
  if (!trimmed) return { valid: false, error: 'Choose a valid folder path.' };
  try {
    const resolved = path.resolve(trimmed);
    if (!fs.existsSync(resolved)) {
      fs.mkdirSync(resolved, { recursive: true });
    }
    const stat = fs.statSync(resolved);
    if (!stat.isDirectory()) return { valid: false, error: 'Selected path is not a directory.' };
    const probe = path.join(resolved, `.lekha_cloud_probe_${Date.now()}.tmp`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return { valid: true };
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Cannot write to selected folder.' };
  }
}

export function mirrorBackupArchive(
  sourceBackupPath: string,
  mirrorDir: string,
  maxBackupsToRetain: number = 30
): { success: boolean; copiedPath?: string; pruned?: number; error?: string } {
  if (!sourceBackupPath || !mirrorDir) {
    return { success: false, error: 'Source backup path and mirror directory are required.' };
  }
  try {
    if (!fs.existsSync(sourceBackupPath)) {
      return { success: false, error: 'Source backup archive does not exist.' };
    }
    const resolvedDir = path.resolve(mirrorDir);
    if (!fs.existsSync(resolvedDir)) {
      fs.mkdirSync(resolvedDir, { recursive: true });
    }
    const destPath = path.join(resolvedDir, path.basename(sourceBackupPath));
    fs.copyFileSync(sourceBackupPath, destPath);
    const pruned = pruneOldBackups(resolvedDir, maxBackupsToRetain);
    return { success: true, copiedPath: destPath, pruned };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Cloud folder mirror copy failed.' };
  }
}
