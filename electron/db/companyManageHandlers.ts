import { ipcMain, app, dialog, shell } from 'electron';
import * as path from 'path';
import { getActiveCompanyPath, getCompanyDb, closeCompanyDatabase } from './dbManager';
import { getAssetPath } from './assetPaths';
import { getAppDatabase } from './appDb';
import { authorizeSessionCompany, deauthorizeSessionCompany, requirePermission } from '../engine/auth/session';
import { grantCompanyAccessIfRestricted } from '../engine/auth/authService';
import { splitCompanyDatabase } from '../engine/splitCompanyEngine';
import { describeCompanyFile } from './queries/companyListQuery';
import { recordRecentCompany } from './queries/recentCompaniesQueries';
import { markCompanyExplicitlyClosed } from '../singleInstance';
import { getAppSetting } from './queries/appSettingsQueries';
import { getSavedBackupDir } from './backupHandlers';
import { tryMirrorToCloudFolder } from './backupExtrasHandlers';
import { runAutoBackupCycle } from '../engine/backup/autoBackupEngine';
import {
  applyCompanySecurityLock,
  collectCompanySearchDirs,
  deleteCompanyTarget,
  setDefaultCompaniesDir,
  type DeleteCompanyMode
} from '../engine/companyStorage';
import {
  addOpenCompanyUser,
  listOpenCompanyUsers,
  readCompanyAuthSummary,
  updateOpenCompanyUser
} from '../engine/companyUsersEngine';

export function resolveUserDocumentsDir(): string {
  if (process.env.LEKHA_USER_DATA) {
    return path.join(process.env.LEKHA_USER_DATA, 'Documents');
  }
  try {
    return app ? app.getPath('documents') : process.cwd();
  } catch {
    return process.cwd();
  }
}

export function registerCompanyManageIpcHandlers(): void {
  ipcMain.handle('db:getCompanyLocations', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const appDb = getAppDatabase(userData, getAssetPath('migrations'));
      const { defaultDir, legacyDir, isCustom } = collectCompanySearchDirs(
        appDb,
        userData,
        resolveUserDocumentsDir()
      );
      return { success: true, defaultDir, legacyDir, isCustom };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:chooseCompanyFolder', async (_event, options?: { saveAsDefault?: boolean; initialDir?: string }) => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const appDb = getAppDatabase(userData, getAssetPath('migrations'));
      const { defaultDir } = collectCompanySearchDirs(appDb, userData, resolveUserDocumentsDir());
      const res = await dialog.showOpenDialog({
        title: 'Choose Folder for LekhaPro Company Files',
        defaultPath: options?.initialDir || defaultDir,
        properties: ['openDirectory', 'createDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) {
        return { success: false, canceled: true };
      }
      const chosen = res.filePaths[0];
      if (options?.saveAsDefault) {
        setDefaultCompaniesDir(appDb, chosen);
      }
      return { success: true, folderPath: chosen };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:showCompanyInFolder', async (_event, arg: string | { filePath: string }) => {
    try {
      const rawPath = typeof arg === 'string' ? arg : arg?.filePath || '';
      if (!rawPath) return { success: false, error: 'No path provided.' };
      const resolved = path.resolve(rawPath);
      shell.showItemInFolder(resolved);
      return { success: true, filePath: resolved };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle(
    'db:deleteCompany',
    async (_event, payload: { filePath: string; mode: DeleteCompanyMode; password?: string }) => {
      try {
        requirePermission('company.delete');
        const userData = app ? app.getPath('userData') : process.cwd();
        const appDb = getAppDatabase(userData, getAssetPath('migrations'));
        const activePath = getActiveCompanyPath();

        const result = await deleteCompanyTarget({
          appDb,
          userData,
          filePath: payload.filePath,
          mode: payload.mode || 'trash',
          password: payload.password,
          activePath,
          closeActive: () => {
            closeCompanyDatabase();
            deauthorizeSessionCompany();
            markCompanyExplicitlyClosed();
          },
          trashFile: (p) => shell.trashItem(p)
        });
        return { success: true, ...result };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('db:getCompanySecurity', async () => {
    try {
      const activePath = getActiveCompanyPath();
      if (!activePath) return { success: true, hasPassword: false, hasUsers: false, passwordHint: null };
      const sum = readCompanyAuthSummary(activePath);
      return { success: true, hasPassword: sum.requiresLogin, hasUsers: sum.hasUsers, passwordHint: sum.passwordHint };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:listCompanyUsers', async () => {
    try {
      const users = listOpenCompanyUsers(getCompanyDb());
      return { success: true, data: users };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:addCompanyUser', async (_event, input) => {
    try {
      const user = addOpenCompanyUser(getCompanyDb(), input);
      return { success: true, data: user };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:updateCompanyUser', async (_event, action) => {
    try {
      updateOpenCompanyUser(getCompanyDb(), action);
      return { success: true, data: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle(
    'db:updateCompanySecurity',
    async (_event, payload: { currentPassword?: string; newPassword?: string | null; hint?: string | null }) => {
      try {
        requirePermission('company.create');
        const db = getCompanyDb();
        const status = applyCompanySecurityLock(db, payload || {});
        return { success: true, ...status };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('db:splitCompany', async (_event, params: { splitDate: string; capitalLedgerId?: string }) => {
    try {
      requirePermission('company.create');
      const activePath = getActiveCompanyPath();
      if (!activePath) {
        return { success: false, error: 'Open a company before splitting books.' };
      }
      const res = splitCompanyDatabase({
        sourcePath: activePath,
        splitDate: params.splitDate,
        capitalLedgerId: params.capitalLedgerId
      });
      try {
        authorizeSessionCompany(res.archiveFilePath);
        authorizeSessionCompany(res.activeFilePath);
        const userData = app ? app.getPath('userData') : process.cwd();
        const appDb = getAppDatabase(userData, getAssetPath('migrations'));
        grantCompanyAccessIfRestricted(appDb, res.archiveFilePath);
        grantCompanyAccessIfRestricted(appDb, res.activeFilePath);
        const archInfo = describeCompanyFile(res.archiveFilePath);
        const actInfo = describeCompanyFile(res.activeFilePath);
        recordRecentCompany(appDb, res.archiveFilePath, archInfo.name);
        recordRecentCompany(appDb, res.activeFilePath, actInfo.name);
      } catch {}
      return { success: true, data: res };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}

export async function tryAutoBackupOnClose(userData: string): Promise<void> {
  try {
    const activePath = getActiveCompanyPath();
    const appDb = getAppDatabase(userData, getAssetPath('migrations'));
    const autoOn = getAppSetting(appDb, 'auto_backup_on_close') !== '0';
    if (autoOn && activePath) {
      const cycleRes = await runAutoBackupCycle(getCompanyDb(), activePath, {
        enabled: true,
        destinationDir: getSavedBackupDir(),
        intervalMinutes: 0,
        maxBackupsToRetain: 30
      });
      if (cycleRes?.backupFilePath) {
        try { tryMirrorToCloudFolder(cycleRes.backupFilePath); } catch {}
      }
    }
  } catch {
    // Never block closing company if auto-backup fails
  }
}
