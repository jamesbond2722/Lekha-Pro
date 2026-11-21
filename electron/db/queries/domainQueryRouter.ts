import type { SqliteDatabase } from '../types';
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
  reopenFinancialYearQuery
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

    default:
      return undefined;
  }
}
