import { ipcMain, app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import {
  openCompanyDatabase,
  closeCompanyDatabase,
  getActiveCompanyPath,
  getCompanyDb
} from './dbManager';
import { seedCompanyDatabase, CreateCompanyOptions } from './queries/companySeeder';
import { describeCompanyFile, listCompanyFiles } from './queries/companyListQuery';
import {
  listRecentCompanies,
  recordRecentCompany
} from './queries/recentCompaniesQueries';
import { getAssetPath } from './assetPaths';
import { getAppDatabase } from './appDb';
import { tryAutoBackupOnClose } from './companyManageHandlers';
import {
  requirePermission,
  authorizeSessionCompany,
  deauthorizeSessionCompany,
  startSession,
  PLACEHOLDER_OWNER
} from '../engine/auth/session';
import {
  buildUniqueCompanyFilePath,
  collectCompanySearchDirs
} from '../engine/companyStorage';
import {
  listOpenCompanyUsers,
  readCompanyAuthSummary,
  verifyCompanyLoginCredentials
} from '../engine/companyUsersEngine';
import { registerCompanyManageIpcHandlers, resolveUserDocumentsDir } from './companyManageHandlers';
import {
  clearCompanyExplicitlyClosed,
  consumePendingCompanyFile,
  isCompanyExplicitlyClosed,
  markCompanyExplicitlyClosed
} from '../singleInstance';

export function registerCompanyIpcHandlers(): void {
  registerCompanyManageIpcHandlers();

  ipcMain.handle('db:listCompanies', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const appDb = getAppDatabase(userData, getAssetPath('migrations'));
      const { searchDirs } = collectCompanySearchDirs(appDb, userData, resolveUserDocumentsDir());
      const byPath = new Map<string, ReturnType<typeof describeCompanyFile>>();

      for (const dir of searchDirs) {
        for (const info of listCompanyFiles(dir)) {
          byPath.set(path.resolve(info.filePath).toLowerCase(), info);
        }
      }

      const candidatePaths: string[] = [];
      const active = getActiveCompanyPath();
      if (active) candidatePaths.push(active);
      const lastActiveFile = path.join(userData, 'last_company.txt');
      if (fs.existsSync(lastActiveFile)) {
        const lastPath = fs.readFileSync(lastActiveFile, 'utf8').trim();
        if (lastPath) candidatePaths.push(lastPath);
      }
      for (const p of candidatePaths) {
        const resolved = path.resolve(p);
        const key = resolved.toLowerCase();
        if (!byPath.has(key) && fs.existsSync(resolved)) {
          byPath.set(key, describeCompanyFile(resolved));
        }
      }

      return { success: true, companies: Array.from(byPath.values()) };
    } catch (err: any) {
      return { success: false, companies: [], error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:listRecentCompanies', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const migrationsDir = getAssetPath('migrations');
      const appDb = getAppDatabase(userData, migrationsDir);
      return { success: true, companies: listRecentCompanies(appDb) };
    } catch (err: any) {
      return { success: false, companies: [], error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:consumePendingOpenFile', async () => {
    try {
      return { success: true, filePath: consumePendingCompanyFile() };
    } catch (err: any) {
      return { success: false, filePath: null, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:getDefaultCompanyPath', async () => {
    try {
      if (isCompanyExplicitlyClosed()) {
        return { success: true, filePath: null };
      }
      const active = getActiveCompanyPath();
      if (active && fs.existsSync(active)) {
        return { success: true, filePath: active };
      }
      const userData = app ? app.getPath('userData') : process.cwd();
      const lastActiveFile = path.join(userData, 'last_company.txt');
      if (fs.existsSync(lastActiveFile)) {
        const lastPath = fs.readFileSync(lastActiveFile, 'utf8').trim();
        if (lastPath && fs.existsSync(lastPath)) {
          return { success: true, filePath: lastPath };
        }
      }
      const appDb = getAppDatabase(userData, getAssetPath('migrations'));
      const { searchDirs } = collectCompanySearchDirs(appDb, userData, resolveUserDocumentsDir());
      for (const dir of searchDirs) {
        if (fs.existsSync(dir)) {
          const files = fs.readdirSync(dir).filter((f) => f.endsWith('.lekha'));
          if (files.length > 0) {
            return { success: true, filePath: path.join(dir, files[0]) };
          }
        }
      }
      return { success: true, filePath: null };
    } catch (err: any) {
      return { success: false, filePath: null, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:browseCompanyFile', async () => {
    try {
      const { dialog } = require('electron');
      const res = await dialog.showOpenDialog({
        title: 'Open LekhaPro Company File (.lekha)',
        filters: [{ name: 'LekhaPro Company File', extensions: ['lekha'] }],
        properties: ['openFile']
      });
      if (!res.canceled && res.filePaths.length > 0) {
        return { success: true, filePath: res.filePaths[0] };
      }
      return { success: false, canceled: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle(
    'db:openCompany',
    async (_event, arg: string | { filePath: string; username?: string; password?: string }) => {
      const filePath = typeof arg === 'string' ? arg : arg?.filePath || '';
      const username = typeof arg === 'object' ? arg?.username : undefined;
      const password = typeof arg === 'object' ? arg?.password : undefined;
      try {
        const migrationsDir = getAssetPath('migrations');
        const userData = app ? app.getPath('userData') : process.cwd();
        const appDb = getAppDatabase(userData, migrationsDir);
        const info = describeCompanyFile(filePath);
        const activePath = getActiveCompanyPath();
        const isAlreadyOpen =
          Boolean(activePath) &&
          path.resolve(activePath!).toLowerCase() === path.resolve(filePath).toLowerCase();

        // Switching away immediately clears prior company credentials.
        if (!isAlreadyOpen && activePath) {
          deauthorizeSessionCompany(activePath);
          startSession(PLACEHOLDER_OWNER);
        }

        // Pure per-company login (credentials live exclusively inside target .lekha).
        const authSummary = readCompanyAuthSummary(filePath);
        if (authSummary.requiresLogin && !isAlreadyOpen) {
          const authMode = authSummary.hasUsers ? 'company_credentials' : 'company_password';
          if (password === undefined) {
            return {
              success: false,
              requiresAuth: true,
              authMode,
              filePath,
              companyName: info.name,
              passwordHint: authSummary.passwordHint,
              version: 0,
              error: authSummary.hasUsers
                ? `Sign in with a username and password for "${info.name}".`
                : `Enter the password to open "${info.name}".`
            };
          }
          const verifiedUser = verifyCompanyLoginCredentials(filePath, username || '', password);
          startSession(verifiedUser);
          authorizeSessionCompany(filePath);
        } else if (!isAlreadyOpen) {
          startSession(PLACEHOLDER_OWNER);
          authorizeSessionCompany(filePath);
        } else {
          authorizeSessionCompany(filePath);
        }

        const res = openCompanyDatabase(filePath, migrationsDir);
        if (res.success) {
          clearCompanyExplicitlyClosed();
          fs.writeFileSync(path.join(userData, 'last_company.txt'), filePath, 'utf8');
          recordRecentCompany(appDb, filePath, info.name);
        }
        return res;
      } catch (err: any) {
        return { success: false, filePath, version: 0, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('db:createCompany', async (_event, options: CreateCompanyOptions) => {
    try {
      requirePermission('company.create');
      const userData = app ? app.getPath('userData') : process.cwd();
      const templatesDir = getAssetPath('templates');
      const migrationsDir = getAssetPath('migrations');
      const appDb = getAppDatabase(userData, migrationsDir);
      const { defaultDir } = collectCompanySearchDirs(appDb, userData, resolveUserDocumentsDir());
      const targetDir = options.saveFolder?.trim() || defaultDir;
      const targetPath = options.filePath || buildUniqueCompanyFilePath(targetDir, options.companyName);

      const seedRes = seedCompanyDatabase({
        ...options,
        filePath: targetPath,
        templatesDir,
        migrationsDir
      });

      const openRes = openCompanyDatabase(targetPath, migrationsDir);
      if (openRes.success) {
        authorizeSessionCompany(targetPath);
        try {
          const createdUsers = listOpenCompanyUsers(getCompanyDb());
          if (createdUsers.length > 0) {
            const firstOwner = createdUsers[0];
            startSession({
              userId: firstOwner.id,
              username: firstOwner.username,
              displayName: firstOwner.displayName,
              role: firstOwner.role
            });
          } else {
            startSession(PLACEHOLDER_OWNER);
          }
          clearCompanyExplicitlyClosed();
          fs.writeFileSync(path.join(userData, 'last_company.txt'), targetPath, 'utf8');
          recordRecentCompany(appDb, targetPath, options.companyName);
        } catch {}
      }
      return { success: true, filePath: targetPath, openRes, seedRes };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:getEntityRegistry', async () => {
    try {
      const regPath = path.join(getAssetPath('templates'), 'entity_registry.json');
      if (!fs.existsSync(regPath)) {
        return { success: false, error: 'Entity registry not found on disk' };
      }
      const raw = fs.readFileSync(regPath, 'utf8');
      return { success: true, data: JSON.parse(raw) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('db:closeCompany', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      await tryAutoBackupOnClose(userData);
      closeCompanyDatabase();
      deauthorizeSessionCompany();
      startSession(PLACEHOLDER_OWNER);
      markCompanyExplicitlyClosed();
      const lastActiveFile = path.join(userData, 'last_company.txt');
      if (fs.existsSync(lastActiveFile)) {
        fs.unlinkSync(lastActiveFile);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}
