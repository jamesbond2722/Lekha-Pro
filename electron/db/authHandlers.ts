/**
 * LekhaPro: IPC endpoints for sign-in and user management.
 * The renderer never decides a permission; every call lands here.
 * Rule: Strictly < 300 lines.
 */

import { ipcMain, app } from 'electron';
import { getAppDatabase } from './appDb';
import { getAssetPath } from './assetPaths';
import {
  addUser,
  changeOwnPassword,
  changeUserRole,
  getAuthStatus,
  getCompanyAccess,
  listLoginProfiles,
  listUserAccounts,
  lock,
  login,
  recoverPassword,
  resetUserPassword,
  saveCompanyAccess,
  setAccountActive,
  setupOwner,
  skipSetup
} from '../engine/auth/authService';
import type { UserRole } from '../engine/auth/authEngine';
import { getAllAppSettings, setAppSetting } from './queries/appSettingsQueries';

function appDatabase() {
  const userData = app ? app.getPath('userData') : process.cwd();
  return getAppDatabase(userData, getAssetPath('migrations'));
}

function fail(err: any) {
  return { success: false, error: err?.message || String(err) };
}

export function registerAuthIpcHandlers(): void {
  ipcMain.handle('auth:status', async () => {
    try {
      return { success: true, data: getAuthStatus(appDatabase()) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:setupOwner', async (_event, input) => {
    try {
      return { success: true, data: setupOwner(appDatabase(), input) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:skipSetup', async () => {
    try {
      return { success: true, data: skipSetup(appDatabase()) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:login', async (_event, input) => {
    try {
      return {
        success: true,
        data: login(appDatabase(), input?.username, input?.password, input?.companyFilePath)
      };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:lock', async () => {
    try {
      lock();
      return { success: true, data: getAuthStatus(appDatabase()) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:listLoginProfiles', async () => {
    try {
      return { success: true, data: listLoginProfiles(appDatabase()) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:listUsers', async () => {
    try {
      return { success: true, data: listUserAccounts(appDatabase()) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:addUser', async (_event, input) => {
    try {
      return { success: true, data: addUser(appDatabase(), input) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:resetPassword', async (_event, input) => {
    try {
      resetUserPassword(appDatabase(), input?.userId, input?.newPassword);
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:changePassword', async (_event, input) => {
    try {
      changeOwnPassword(appDatabase(), input?.currentPassword, input?.newPassword);
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:recoverPassword', async (_event, input) => {
    try {
      recoverPassword(
        appDatabase(),
        input?.username,
        input?.recoveryKey,
        input?.newPassword
      );
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:setActive', async (_event, input) => {
    try {
      setAccountActive(appDatabase(), input?.userId, Boolean(input?.active));
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:setRole', async (_event, input) => {
    try {
      changeUserRole(appDatabase(), input?.userId, input?.role as UserRole);
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:getCompanyAccess', async (_event, userId: string) => {
    try {
      return { success: true, data: getCompanyAccess(appDatabase(), userId) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('auth:setCompanyAccess', async (_event, input) => {
    try {
      saveCompanyAccess(appDatabase(), input?.userId, input?.rows || []);
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('settings:getAll', async () => {
    try {
      return { success: true, data: getAllAppSettings(appDatabase()) };
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle('settings:set', async (_event, input: { key: string; value: string }) => {
    try {
      if (!input?.key) throw new Error('Setting key is required');
      setAppSetting(appDatabase(), input.key, String(input.value ?? ''));
      return { success: true, data: true };
    } catch (err) {
      return fail(err);
    }
  });
}
