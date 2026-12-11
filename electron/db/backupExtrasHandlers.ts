import { ipcMain, app, dialog } from 'electron';
import * as path from 'path';
import { getActiveCompanyPath, getCompanyDb } from './dbManager';
import { getAssetPath } from './assetPaths';
import { getAppDatabase } from './appDb';
import { getAppSetting, setAppSetting } from './queries/appSettingsQueries';
import { requirePermission } from '../engine/auth/session';
import { createCompanyBackup } from '../engine/backup/backupEngine';
import { getSavedBackupDir } from './backupHandlers';
import { generateAuditorPackZip, resolveAuditorPackRange } from '../engine/backup/auditorPackEngine';
import {
  detectCommonCloudFolders,
  mirrorBackupArchive,
  validateCloudMirrorFolder
} from '../engine/backup/cloudMirrorEngine';

const CLOUD_MIRROR_DIR_KEY = 'cloud_backup_mirror_dir';

function getUserDataPath(): string {
  return app ? app.getPath('userData') : process.env.LEKHA_USER_DATA || process.cwd();
}

export function getSavedCloudMirrorDir(): string {
  try {
    const appDb = getAppDatabase(getUserDataPath(), getAssetPath('migrations'));
    return (getAppSetting(appDb, CLOUD_MIRROR_DIR_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function tryMirrorToCloudFolder(sourceBackupPath: string): { mirroredPath?: string } {
  try {
    const mirrorDir = getSavedCloudMirrorDir();
    if (!mirrorDir) return {};
    const res = mirrorBackupArchive(sourceBackupPath, mirrorDir, 30);
    return res.success ? { mirroredPath: res.copiedPath } : {};
  } catch {
    return {};
  }
}

export function registerBackupExtrasIpcHandlers(): void {
  ipcMain.handle(
    'backup:exportAuditorPack',
    async (_event, opts?: { companyName?: string; fromDate?: string; toDate?: string; outputPath?: string }) => {
      try {
        requirePermission('backup.create');
        const db = getCompanyDb();
        const activePath = getActiveCompanyPath();
        if (!activePath) {
          return { success: false, error: 'Open a company before exporting the CA / Auditor Pack.' };
        }
        const { companyName, fromDate, toDate } = resolveAuditorPackRange(db, opts);

        let outputPath = opts?.outputPath;
        if (!outputPath) {
          const safeName = companyName.replace(/[^a-zA-Z0-9_-]/g, '_');
          const docs = app ? app.getPath('documents') : process.cwd();
          const res = await dialog.showSaveDialog({
            title: 'Save CA / Auditor Verification Pack (.zip)',
            defaultPath: path.join(docs, `AuditorPack_${safeName}_${toDate}.zip`),
            filters: [{ name: 'ZIP Archive', extensions: ['zip'] }]
          });
          if (res.canceled || !res.filePath) {
            return { success: false, canceled: true };
          }
          outputPath = res.filePath;
        }

        const result = generateAuditorPackZip(db, { companyName, fromDate, toDate, outputPath });
        return { success: true, data: result };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('backup:getCloudMirror', async () => {
    try {
      return {
        success: true,
        data: {
          folderPath: getSavedCloudMirrorDir(),
          detectedFolders: detectCommonCloudFolders()
        }
      };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:chooseCloudMirror', async (_event, opts?: { folderPath?: string }) => {
    try {
      let chosen = opts?.folderPath?.trim();
      if (!chosen) {
        const res = await dialog.showOpenDialog({
          title: 'Choose Cloud-Synced Backup Mirror Folder (OneDrive / Drive / Dropbox)',
          defaultPath: getSavedCloudMirrorDir() || getSavedBackupDir(),
          properties: ['openDirectory', 'createDirectory']
        });
        if (res.canceled || res.filePaths.length === 0) {
          return { success: false, canceled: true };
        }
        chosen = path.resolve(res.filePaths[0]);
      } else {
        chosen = path.resolve(chosen);
      }

      const check = validateCloudMirrorFolder(chosen);
      if (!check.valid) {
        return { success: false, error: check.error || 'Selected folder is not writable.' };
      }
      const appDb = getAppDatabase(getUserDataPath(), getAssetPath('migrations'));
      setAppSetting(appDb, CLOUD_MIRROR_DIR_KEY, chosen);
      return { success: true, data: chosen };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:clearCloudMirror', async () => {
    try {
      const appDb = getAppDatabase(getUserDataPath(), getAssetPath('migrations'));
      setAppSetting(appDb, CLOUD_MIRROR_DIR_KEY, '');
      return { success: true, data: '' };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:mirrorNow', async () => {
    try {
      requirePermission('backup.create');
      const mirrorDir = getSavedCloudMirrorDir();
      if (!mirrorDir) {
        return { success: false, error: 'Select a Cloud Mirror folder first.' };
      }
      const db = getCompanyDb();
      const activePath = getActiveCompanyPath();
      if (!activePath) {
        return { success: false, error: 'Open a company before mirroring a backup.' };
      }
      const res = await createCompanyBackup(db, {
        companyFilePath: activePath,
        destinationDir: getSavedBackupDir()
      });
      const mirrored = mirrorBackupArchive(res.backupFilePath, mirrorDir, 30);
      if (!mirrored.success) {
        return { success: false, error: mirrored.error || 'Cloud folder mirror failed.' };
      }
      return { success: true, data: { sourcePath: res.backupFilePath, copiedPath: mirrored.copiedPath } };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}
