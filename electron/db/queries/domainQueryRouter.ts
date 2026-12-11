import type { SqliteDatabase } from '../types';
import { saveScanItemAlias, listScanItemAliases } from '../../engine/scanAliasEngine';
import {
  insertEditLogRowQuery,
  getEditLogsByEntityQuery,
  getRecentEditLogsQuery,
  verifyEditLogChainQuery
} from './editLogQueries';
import {
  getAllFinancialYearsQuery,
  getActiveFinancialYearQuery,
  getLedgerFyOpeningQuery,
  preCheckYearEndQuery,
  closeFinancialYearQuery,
  reopenFinancialYearQuery,
  syncAndListFinancialYearsQuery
} from './financialYearQueries';
import {
  getLockSettingsQuery,
  setBooksLockDateQuery,
  setVoucherTypeLockQuery,
  getLockOverrideLogsQuery
} from './lockDateQueries';
import {
  getAllVoucherSeriesQuery,
  getVoucherSeriesByIdQuery,
  saveVoucherSeriesQuery
} from './seriesQueries';
import {
  searchGlobalQuery,
  indexEntityQuery,
  removeEntityFromIndexQuery
} from './searchQueries';
import {
  getFeatureFlagsQuery,
  isFeatureEnabledQuery,
  setFeatureFlagQuery,
  setMultipleFeatureFlagsQuery,
  getCompanyProfileQuery,
  setCompanyProfileQuery,
  getFeatureDefinitionsQuery,
  resetFeaturesToIndustryQuery
} from './featureQueries';
import { loadIndustryManifests } from '../../engine/industryEngine';
import {
  loadAllReportDefinitions,
  getReportDefinition,
  executeReport
} from '../../engine/reports';
import {
  saveReportViewQuery,
  getReportViewsQuery,
  deleteReportViewQuery,
  savePrintTemplateQuery,
  getPrintTemplatesQuery,
  getPrintTemplateByIdQuery,
  deletePrintTemplateQuery,
  saveReportScheduleQuery,
  getReportSchedulesQuery,
  deleteReportScheduleQuery,
  updateScheduleLastRunQuery
} from './reportFrameworkQueries';
import { executeVoucherDomainQuery } from './voucherDomainRouter';
import { executeBankingDomainQuery } from './bankingDomainRouter';
import { executeInventoryDomainQuery } from './inventoryDomainRouter';
import { executeGstDomainQuery } from './gstDomainRouter';
import { executeTaxDomainQuery } from './taxDomainRouter';
import { executeBackupDomainQuery } from './backupDomainRouter';
import { executeInstitutionDomainQuery } from './institutionDomainRouter';
import {
  buildCompanyContextForScan,
  analyzeOcrDocumentForCompany,
  listScanDocuments,
  markScanDocumentPosted,
  saveSupplierTemplateFromCorrection,
  answerVoiceQuery
} from '../../engine/scanBridgeEngine';
import { getSession } from '../../engine/auth/session';
import * as gstr2bHandlers from './gstr2bDomainHandlers';
import { sanitizeCsvCell } from '../../../src/shared/csvSanitizer';
import { executeStatutoryDomainQuery } from './statutoryDomainRouter';
import { executePluginDomainQuery } from './pluginDomainRouter';
import { executeProposalDomainQuery } from './proposalDomainRouter';

export function executeDomainQuery(db: SqliteDatabase, queryName: string, params?: any): any {
  switch (queryName) {
    // Edit Log
    case 'editLog:insert':
      return insertEditLogRowQuery(db, params);
    case 'editLog:getByEntity':
      return getEditLogsByEntityQuery(db, params?.entity_type, params?.entity_id);
    case 'editLog:getRecent':
      return getRecentEditLogsQuery(db, params);
    case 'editLog:verifyChain':
      return verifyEditLogChainQuery(db);

    // Financial Year
    case 'fy:getAll':
      return getAllFinancialYearsQuery(db);
    case 'fy:sync':
      return syncAndListFinancialYearsQuery(db);
    case 'fy:getActive':
      return getActiveFinancialYearQuery(db);
    case 'fy:getOpening':
      return getLedgerFyOpeningQuery(db, params?.fyId);
    case 'fy:preCheck':
      return preCheckYearEndQuery(db, params?.fyId);
    case 'fy:close':
      return closeFinancialYearQuery(db, params);
    case 'fy:reopen':
      return reopenFinancialYearQuery(db, params);

    // Lock Dates
    case 'lock:getSettings':
      return getLockSettingsQuery(db);
    case 'lock:setBooksLock':
      return setBooksLockDateQuery(db, params);
    case 'lock:setVoucherTypeLock':
      return setVoucherTypeLockQuery(db, params);
    case 'lock:getOverrideLogs':
      return getLockOverrideLogsQuery(db);

    // Series
    case 'series:getAll':
      return getAllVoucherSeriesQuery(db);
    case 'series:getById':
      return getVoucherSeriesByIdQuery(db, params?.id);
    case 'series:save':
      return saveVoucherSeriesQuery(db, params);

    // Search
    case 'search:global':
      return searchGlobalQuery(db, params);
    case 'search:index':
      return indexEntityQuery(db, params);
    case 'search:remove':
      return removeEntityFromIndexQuery(db, params?.refId);

    // Features & Company Profile
    case 'feature:getAll':
      return getFeatureFlagsQuery(db);
    case 'feature:isEnabled':
      return isFeatureEnabledQuery(db, params);
    case 'feature:set':
      return setFeatureFlagQuery(db, params);
    case 'feature:setMultiple':
      return setMultipleFeatureFlagsQuery(db, params);
    case 'feature:getDefinitions':
      return getFeatureDefinitionsQuery();
    case 'feature:resetToIndustry':
      return resetFeaturesToIndustryQuery(db);
    case 'industry:getAll':
      return loadIndustryManifests();
    case 'profile:get':
      return getCompanyProfileQuery(db);
    case 'profile:set':
      return setCompanyProfileQuery(db, params);

    // Universal Report Framework (Phase 8)
    case 'report:getDefs':
      return loadAllReportDefinitions();
    case 'report:getDef':
      return getReportDefinition(params?.id);
    case 'report:execute':
      return executeReport(db, params?.reportId, params?.params);

    // Saved Views
    case 'reportView:save':
      return saveReportViewQuery(db, params);
    case 'reportView:get':
      return getReportViewsQuery(db, params?.reportId);
    case 'reportView:delete':
      return deleteReportViewQuery(db, params?.viewId);

    // Print Templates
    case 'printTemplate:save':
      return savePrintTemplateQuery(db, params);
    case 'printTemplate:get':
      return getPrintTemplatesQuery(db, params?.docType);
    case 'printTemplate:getById':
      return getPrintTemplateByIdQuery(db, params?.id);
    case 'printTemplate:delete':
      return deletePrintTemplateQuery(db, params?.id);

    // Report Schedules
    case 'reportSchedule:save':
      return saveReportScheduleQuery(db, params);
    case 'reportSchedule:getAll':
      return getReportSchedulesQuery(db);
    case 'reportSchedule:delete':
      return deleteReportScheduleQuery(db, params?.id);
    case 'reportSchedule:updateLastRun':
      return updateScheduleLastRunQuery(db, params?.id, params?.lastRunAt);

    // Scan Bill & Voice Assistant
    case 'scan:analyze':
      return analyzeOcrDocumentForCompany(db, params);
    case 'scan:list':
      return listScanDocuments(db);
    case 'scan:markPosted':
      return markScanDocumentPosted(db, params?.scanId, params?.voucherId);
    case 'scan:saveTemplate':
      return saveSupplierTemplateFromCorrection(db, params);
    case 'scan:saveAlias':
      return saveScanItemAlias(db, params);
    case 'scan:listAliases':
      return listScanItemAliases(db, params?.supplierGstin);
    case 'voice:context':
      return buildCompanyContextForScan(db, params?.today);
    case 'voice:query':
      return answerVoiceQuery(db, params || {});

    // Batch 3: GSTR-2B & ITC Reversal Handlers
    case 'gstr2bLoadRows':
      return gstr2bHandlers.loadGstr2bRows({ db, performedBy: getSession()?.username ?? 'owner' }, params?.period ?? '');
    case 'gstr2bLoadBooks':
      return gstr2bHandlers.loadBooksFor2b({ db, performedBy: getSession()?.username ?? 'owner' }, params?.period ?? '');
    case 'gstr2bSaveImport':
      return gstr2bHandlers.saveGstr2bImport({ db, performedBy: getSession()?.username ?? 'owner' }, params?.period ?? '', params?.records ?? []);
    case 'gstr2bRunMatch':
      return gstr2bHandlers.runGstr2bMatch({ db, performedBy: getSession()?.username ?? 'owner' }, params?.period ?? '', params?.booksRecords ?? []);
    case 'gstr2bSetAction':
      return gstr2bHandlers.setGstr2bAction({ db, performedBy: getSession()?.username ?? 'owner' }, params?.row, params?.action ?? null);
    case 'gstr2bExportCsv':
      return gstr2bHandlers.exportGstr2bCsv({ db, performedBy: getSession()?.username ?? 'owner' }, params?.period ?? '', sanitizeCsvCell);
    case 'itcReversalLoadPeriod':
      return gstr2bHandlers.loadItcReversalPeriod({ db, performedBy: getSession()?.username ?? 'owner' }, params?.period ?? '');
    case 'itcReversalPostJournal':
      return gstr2bHandlers.postItcReversalJournal(
        { db, performedBy: getSession()?.username ?? 'owner' },
        params?.period ?? '',
        params?.ruleCode ?? 'RULE_42',
        params?.reversal ?? { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
        params?.narration ?? 'ITC Reversal Journal',
        params?.mapping,
      );

    // Batch 4: HSN Directory & Statutory Packs
    case 'hsnSearch':
    case 'hsnGetByCode':
    case 'hsnUpsertMany':
    case 'hsnMarkOverride':
    case 'statutoryPackPreview':
    case 'statutoryPackCommit':
    case 'statutoryPackHistory':
      return executeStatutoryDomainQuery({ db, performedBy: getSession()?.username ?? 'owner' }, queryName, params);

    // Phase P8: Proposed Entries Inbox
    case 'proposal:create':
    case 'proposal:list':
    case 'proposal:countPending':
    case 'proposal:edit':
    case 'proposal:reject':
    case 'proposal:post':
    case 'proposal:undo':
      return executeProposalDomainQuery(db, queryName, params, getSession()?.username ?? 'owner');

    // Batch 5: Offline AI Plugin Studio
    case 'pluginList':
    case 'pluginValidate':
    case 'pluginInstall':
    case 'pluginUninstall':
    case 'pluginToggle':
    case 'pluginRun':
    case 'pluginRunHistory':
    case 'pluginBuildPrompt':
    case 'pluginSavePrompt':
      return executePluginDomainQuery({ db, dbPath: (db as { name?: string }).name ?? '', performedBy: getSession()?.username ?? 'owner' }, queryName, params);

    default: {
      const vchResult = executeVoucherDomainQuery(db, queryName, params);
      if (vchResult !== undefined && vchResult !== null) return vchResult;
      const bankResult = executeBankingDomainQuery(db, queryName, params);
      if (bankResult !== undefined && bankResult !== null) return bankResult;
      const invResult = executeInventoryDomainQuery(db, queryName, params);
      if (invResult !== undefined && invResult !== null) return invResult;
      const gstResult = executeGstDomainQuery(db, queryName, params);
      if (gstResult !== undefined && gstResult !== null) return gstResult;
      const taxResult = executeTaxDomainQuery(db, queryName, params);
      if (taxResult !== undefined && taxResult !== null) return taxResult;
      const backupResult = executeBackupDomainQuery(db, queryName, params);
      if (backupResult !== undefined && backupResult !== null) return backupResult;
      const instResult = executeInstitutionDomainQuery(db, queryName, params);
      if (instResult !== undefined && instResult !== null) return instResult;
      return undefined;
    }
  }
}
