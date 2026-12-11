import { ipcMain, app, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import {
  closeCompanyDatabase,
  getActiveCompanyPath,
  getCompanyDb,
  openCompanyDatabase
} from './dbManager';
import { getAssetPath } from './assetPaths';
import { getAppDatabase } from './appDb';
import { getAppSetting, setAppSetting } from './queries/appSettingsQueries';
import { requirePermission } from '../engine/auth/session';
import { createCompanyBackup } from '../engine/backup/backupEngine';
import { ensureFreshBackup } from '../engine/backup/ensureFreshBackup';
import { restoreCompanyBackup } from '../engine/backup/restoreEngine';
import {
  getAutoBackupStatus,
  listBackupsInDirectory,
  pruneOldBackups
} from '../engine/backup/autoBackupEngine';
import { tryMirrorToCloudFolder } from './backupExtrasHandlers';

const BACKUP_DIR_SETTING_KEY = 'backup_dir';

export function getDefaultSystemBackupDir(): string {
  if (process.env.LEKHA_USER_DATA) {
    return path.join(process.env.LEKHA_USER_DATA, 'backups');
  }

  try {
    const docs = app ? app.getPath('documents') : process.cwd();
    return path.join(docs, 'LekhaPro', 'backups');
  } catch {
    return path.join(process.cwd(), 'backups');
  }
}

export function getSavedBackupDir(): string {
  try {
    const userData = app ? app.getPath('userData') : process.env.LEKHA_USER_DATA || process.cwd();
    const appDb = getAppDatabase(userData, getAssetPath('migrations'));
    const saved = getAppSetting(appDb, BACKUP_DIR_SETTING_KEY);
    if (saved && saved.trim()) {
      return path.resolve(saved.trim());
    }
  } catch {
    // Fall back to system default when app.db is not initialized
  }
  return getDefaultSystemBackupDir();
}

export function resolveBackupDir(requestedDir?: string): string {
  const normalized = (requestedDir || '').trim();
  const isDefaultAlias =
    !normalized ||
    normalized === 'default' ||
    normalized.replace(/\\/g, '/') === 'Documents/LekhaPro/backups';

  if (!isDefaultAlias) {
    return path.resolve(normalized);
  }

  return getSavedBackupDir();
}

export function registerBackupIpcHandlers(): void {
  ipcMain.handle('backup:create', async (_event, options?: { companyFilePath?: string; destinationDir?: string; companyName?: string }) => {
    try {
      requirePermission('backup.create');
      const db = getCompanyDb();
      const activePath = getActiveCompanyPath();
      if (!activePath) {
        return { success: false, error: 'Open a company before creating a backup.' };
      }
      const targetCompany =
        !options?.companyFilePath || options.companyFilePath === 'active'
          ? activePath
          : options.companyFilePath;
      const destDir = resolveBackupDir(options?.destinationDir);
      const res = await createCompanyBackup(db, {
        companyFilePath: targetCompany,
        destinationDir: destDir,
        companyName: options?.companyName
      });
      if (res?.backupFilePath) {
        try { tryMirrorToCloudFolder(res.backupFilePath); } catch {}
      }
      return { success: true, data: res };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:ensureFresh', async (_event, options?: { reason?: string; force?: boolean; maxAgeHours?: number; destinationDir?: string; companyName?: string }) => {
    try {
      requirePermission('backup.create');
      const db = getCompanyDb();
      const activePath = getActiveCompanyPath();
      if (!activePath) {
        return { success: false, error: 'Open a company before creating a backup.' };
      }
      const destDir = resolveBackupDir(options?.destinationDir);
      const res = await ensureFreshBackup(db, {
        companyFilePath: activePath,
        destinationDir: destDir,
        reason: options?.reason || 'safety-gate',
        companyName: options?.companyName,
        force: options?.force,
        maxAgeHours: options?.maxAgeHours
      });
      if (res.created && res.backupFilePath) {
        try { tryMirrorToCloudFolder(res.backupFilePath); } catch {}
      }
      return { success: true, data: res };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:restore', async (_event, options: { backupFilePath: string; targetCompanyFilePath?: string }) => {
    const activePath = getActiveCompanyPath();
    const targetPath =
      !options?.targetCompanyFilePath || options.targetCompanyFilePath === 'active'
        ? activePath
        : options.targetCompanyFilePath;

    try {
      requirePermission('backup.restore');
      if (!targetPath) {
        return { success: false, error: 'No target company file is open to restore into.' };
      }
      const migrationsDir = getAssetPath('migrations');
      const shouldReopen = activePath && path.resolve(activePath) === path.resolve(targetPath);

      if (shouldReopen) {
        closeCompanyDatabase();
      }
      try {
        const res = await restoreCompanyBackup(options.backupFilePath, targetPath);
        if (shouldReopen || !getActiveCompanyPath()) {
          openCompanyDatabase(targetPath, migrationsDir);
        }
        return { success: true, data: res };
      } catch (restoreErr) {
        if (shouldReopen && fs.existsSync(targetPath)) {
          try {
            openCompanyDatabase(targetPath, migrationsDir);
          } catch {}
        }
        throw restoreErr;
      }
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:list', async (_event, options?: { destinationDir?: string }) => {
    try {
      const destDir = resolveBackupDir(options?.destinationDir);
      return { success: true, data: listBackupsInDirectory(destDir) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:getStatus', async (_event, options?: { destinationDir?: string }) => {
    try {
      const destDir = resolveBackupDir(options?.destinationDir);
      return { success: true, data: getAutoBackupStatus(destDir) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:prune', async (_event, options?: { destinationDir?: string; maxRetain?: number }) => {
    try {
      requirePermission('backup.create');
      const destDir = resolveBackupDir(options?.destinationDir);
      return { success: true, data: pruneOldBackups(destDir, options?.maxRetain ?? 30) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:getDefaultDir', async () => {
    try {
      return { success: true, data: getSavedBackupDir() };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:chooseFolder', async () => {
    try {
      const res = await dialog.showOpenDialog({
        title: 'Choose Backup Save Folder',
        defaultPath: getSavedBackupDir(),
        properties: ['openDirectory', 'createDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) {
        return { success: false, canceled: true };
      }
      const chosen = path.resolve(res.filePaths[0]);
      const userData = app ? app.getPath('userData') : process.env.LEKHA_USER_DATA || process.cwd();
      const appDb = getAppDatabase(userData, getAssetPath('migrations'));
      setAppSetting(appDb, BACKUP_DIR_SETTING_KEY, chosen);
      return { success: true, data: chosen };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:resetFolder', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.env.LEKHA_USER_DATA || process.cwd();
      const appDb = getAppDatabase(userData, getAssetPath('migrations'));
      setAppSetting(appDb, BACKUP_DIR_SETTING_KEY, '');
      return { success: true, data: getDefaultSystemBackupDir() };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('backup:chooseRestoreFile', async () => {
    try {
      const res = await dialog.showOpenDialog({
        title: 'Select LekhaPro Backup File (.lekhabak)',
        defaultPath: getSavedBackupDir(),
        filters: [{ name: 'LekhaPro Backup Archive', extensions: ['lekhabak'] }],
        properties: ['openFile']
      });
      if (res.canceled || res.filePaths.length === 0) {
        return { success: false, canceled: true };
      }
      return { success: true, data: res.filePaths[0] };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}
