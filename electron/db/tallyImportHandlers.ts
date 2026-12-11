import { ipcMain, app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { getActiveCompanyPath, getCompanyDb, openCompanyDatabase } from './dbManager';
import { requirePermission } from '../engine/auth/session';
import { createCompanyBackup } from '../engine/backup/backupEngine';
import { resolveBackupDir } from './backupHandlers';
import { executeTallyBundleImport } from '../engine/tallyImportEngine';
import { splitImportedCompanyByYears } from '../engine/tallySplitOrchestrator';
import { getFyForIsoDate } from '../engine/fyHelper';
import { getAllFinancialYearsQuery } from './queries/financialYearQueries';
import { getAssetPath } from './assetPaths';
import { getAppDatabase } from './appDb';
import { describeCompanyFile } from './queries/companyListQuery';
import { recordRecentCompany } from './queries/recentCompaniesQueries';
import { seedCompanyDatabase } from './queries/companySeeder';
import { checkLiveDesktopConnection, fetchLiveDesktopData, type LiveFetchOptions } from '../engine/liveTallyConnector';
import { formatLiveSyncError, isSplitEligibleError } from '../engine/liveTallyTransport';
import { parseXlsxWorkbookBuffer } from '../engine/xlsxReader';
import { buildUniqueCompanyFilePath, collectCompanySearchDirs } from '../engine/companyStorage';
import { resolveUserDocumentsDir } from './companyManageHandlers';
import { authorizeSessionCompany } from '../engine/auth/session';
import { grantCompanyAccessIfRestricted } from '../engine/auth/authService';
import type { TallyImportOptions, TallyParsedBundle } from '../../src/shared/tallyImportTypes';

function createTargetCompanyFromXml(bundle: TallyParsedBundle, options: TallyImportOptions): string {
  requirePermission('company.create');
  const userData = app ? app.getPath('userData') : process.cwd();
  const migrationsDir = getAssetPath('migrations');
  const templatesDir = getAssetPath('templates');
  const appDb = getAppDatabase(userData, migrationsDir);
  const { defaultDir } = collectCompanySearchDirs(appDb, userData, resolveUserDocumentsDir());
  const profile = bundle.companyProfile;
  const rawName = (profile?.name || bundle.companyName || 'Imported Company').trim();
  fs.mkdirSync(defaultDir, { recursive: true });
  const targetPath = buildUniqueCompanyFilePath(defaultDir, rawName);

  const fy = getFyForIsoDate(options.openingFyStartDate || bundle.earliestVoucherDate || '2024-04-01');
  const gstin = profile?.gstin?.trim() || undefined;
  const stateCode = gstin && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : '29';

  seedCompanyDatabase({
    filePath: targetPath,
    companyName: rawName,
    tradeName: profile?.mailingName || rawName,
    gstin,
    state: profile?.state?.trim() || 'Karnataka',
    stateCode,
    panNumber: profile?.pan?.trim() || undefined,
    address: profile?.address?.trim() || undefined,
    phone: profile?.phone?.trim() || undefined,
    email: profile?.email?.trim() || undefined,
    financialYearStart: fy.startDate,
    financialYearEnd: fy.endDate,
    booksBeginningFrom: profile?.booksFrom || bundle.booksFrom || fy.startDate,
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: gstin ? 'REGULAR' : 'UNREGISTERED',
    templatesDir,
    migrationsDir
  });

  const openRes = openCompanyDatabase(targetPath, migrationsDir);
  if (!openRes.success) {
    throw new Error(openRes.error || 'Could not open newly created company file.');
  }
  authorizeSessionCompany(targetPath);
  try {
    fs.writeFileSync(path.join(userData, 'last_company.txt'), targetPath, 'utf8');
    grantCompanyAccessIfRestricted(appDb, targetPath);
    recordRecentCompany(appDb, targetPath, rawName);
  } catch {
    // Non-fatal recent list update
  }
  return targetPath;
}

export function registerTallyImportHandlers(): void {
  ipcMain.handle(
    'tally:importBundle',
    async (_event, payload: { bundle: TallyParsedBundle; options: TallyImportOptions }) => {
      try {
        const session = requirePermission('voucher.create');
        let createdCompanyPath: string | undefined;

        if (payload.options.companyAction === 'create_new' || !getActiveCompanyPath()) {
          createdCompanyPath = createTargetCompanyFromXml(payload.bundle, payload.options);
        }

        const db = getCompanyDb();
        const activePath = getActiveCompanyPath();

        let safetyBackupPath: string | undefined;
        if (activePath && !createdCompanyPath) {
          try {
            const bak = await createCompanyBackup(db, {
              companyFilePath: activePath,
              destinationDir: resolveBackupDir('default')
            });
            if (bak.success) safetyBackupPath = bak.backupFilePath;
          } catch {
            // Do not block import if safety backup directory is unwritable; atomic transaction protects DB
          }
        }

        const effectiveOptions: TallyImportOptions =
          payload.options.companyAction === 'update_current' || payload.options.companyAction === 'create_new'
            ? { ...payload.options, updateCompanyProfile: true }
            : payload.options;

        const summary = executeTallyBundleImport(
          db,
          payload.bundle,
          effectiveOptions,
          session.userId || 'User'
        );
        summary.safetyBackupPath = safetyBackupPath;
        summary.createdCompanyPath = createdCompanyPath;

        if (payload.options.mode === 'split' && activePath && !payload.options.mastersOnly) {
          const fyRows = getAllFinancialYearsQuery(db);
          const selectedSet =
            payload.options.selectedFyIds && payload.options.selectedFyIds.length > 0
              ? new Set(payload.options.selectedFyIds)
              : null;
          const targetFys = fyRows
            .filter((fy) => !selectedSet || selectedSet.has(fy.id))
            .map((fy) => ({ label: fy.label, startDate: fy.start_date }));

          if (targetFys.length > 1) {
            const splitFiles = splitImportedCompanyByYears(activePath, targetFys, path.dirname(activePath));
            summary.splitFiles = splitFiles;

            try {
              const userData = app ? app.getPath('userData') : process.cwd();
              const appDb = getAppDatabase(userData, getAssetPath('migrations'));
              for (const sf of splitFiles) {
                const desc = describeCompanyFile(sf.filePath);
                if (desc?.readable) recordRecentCompany(appDb, sf.filePath, desc.name);
              }
            } catch {
              // Optional recent list registration
            }
          }
        }

        return summary;
      } catch (err: any) {
        return {
          success: false,
          groupsCreated: 0,
          unitsCreated: 0,
          stockGroupsCreated: 0,
          godownsCreated: 0,
          stockItemsImported: 0,
          ledgersImported: 0,
          vouchersImported: 0,
          vouchersSkippedDuplicate: 0,
          vouchersSkippedUnbalanced: 0,
          detectedYears: [],
          warnings: [],
          error: formatLiveSyncError(err)
        };
      }
    }
  );

  ipcMain.handle('tally:livePing', async (_event, payload?: { port?: number }) => {
    try {
      return await checkLiveDesktopConnection(payload?.port);
    } catch (err: any) {
      const port = Number(payload?.port ?? 9000);
      return {
        connected: false,
        port,
        companies: [],
        message: formatLiveSyncError(err, port)
      };
    }
  });

  let liveSyncAborted = false;

  ipcMain.handle('tally:liveCancel', () => {
    liveSyncAborted = true;
    return { success: true };
  });

  ipcMain.handle('tally:liveFetch', async (event, payload?: LiveFetchOptions) => {
    liveSyncAborted = false;
    try {
      return await fetchLiveDesktopData({
        ...(payload || {}),
        parseInMain: true,
        isAborted: () => liveSyncAborted,
        onProgress: (progress) => {
          try {
            if (!event.sender.isDestroyed()) {
              event.sender.send('tally:liveProgress', progress);
            }
          } catch {
            // Non-fatal progress delivery
          }
        }
      });
    } catch (err: any) {
      const port = Number(payload?.port ?? 9000);
      return {
        success: false,
        port,
        canRetrySmallerBatches: isSplitEligibleError(err),
        error: formatLiveSyncError(err, port)
      };
    }
  });

  ipcMain.handle('spreadsheet:parseXlsx', async (_event, payload?: { fileName?: string; bytes?: number[] | Uint8Array }) => {
    try {
      const rawBytes = payload?.bytes;
      if (!rawBytes || (Array.isArray(rawBytes) ? rawBytes.length === 0 : rawBytes.byteLength === 0)) {
        return { success: false, sheets: [], error: 'Excel file is empty.' };
      }
      return parseXlsxWorkbookBuffer(Buffer.from(rawBytes));
    } catch (err: any) {
      return {
        success: false,
        sheets: [],
        error: err?.message || 'Could not read Excel (.xlsx) workbook.'
      };
    }
  });
}
