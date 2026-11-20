import type { SqliteDatabase } from '../types';
import { getCompanySettingsQuery, saveCompanySettingsQuery } from './companyQueries';
import { 
  getAllLedgersQuery, 
  getLedgerByIdQuery, 
  insertLedgerQuery, 
  updateLedgerQuery 
} from './ledgerQueries';
import { 
  getAllVouchersQuery, 
  getVoucherByIdQuery, 
  insertVoucherQuery, 
  cancelVoucherQuery 
} from './voucherQueries';
import { 
  getAllStockItemsQuery, 
  getStockItemByIdQuery, 
  insertStockItemQuery,
  updateStockItemQuery,
  deleteStockItemQuery
} from './stockQueries';
import {
  getAllStockGroupsQuery,
  getStockGroupByIdQuery,
  insertStockGroupQuery,
  updateStockGroupQuery,
  deleteStockGroupQuery,
  getStockGroupTreeQuery
} from './stockGroupQueries';
import {
  getAllGroupsQuery,
  getGroupByIdQuery,
  insertGroupQuery,
  updateGroupQuery,
  deleteGroupQuery
} from './groupQueries';

import {
  getAllStockCategoriesQuery,
  getStockCategoryByIdQuery,
  insertStockCategoryQuery,
  updateStockCategoryQuery,
  deleteStockCategoryQuery
} from './categoryQueries';
import {
  getAllUnitsQuery,
  getUnitByIdQuery,
  insertUnitQuery,
  updateUnitQuery,
  deleteUnitQuery
} from './unitQueries';
import {
  getAllGodownsQuery,
  getGodownByIdQuery,
  insertGodownQuery,
  updateGodownQuery,
  deleteGodownQuery,
  getItemGodownOpeningBalancesQuery,
  saveItemGodownOpeningBalancesQuery
} from './godownQueries';
import {
  getAllFinancialYearsQuery,
  getActiveFinancialYearQuery,
  getLedgerFyOpeningQuery,
  preCheckYearEndQuery,
  closeFinancialYearQuery,
  reopenFinancialYearQuery
} from './financialYearQueries';
import {
  insertEditLogRowQuery,
  getEditLogsByEntityQuery,
  getRecentEditLogsQuery,
  verifyEditLogChainQuery
} from './editLogQueries';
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

export * from './companyQueries';
export * from './ledgerQueries';
export * from './voucherQueries';
export * from './stockQueries';
export * from './stockGroupQueries';
export * from './categoryQueries';
export * from './unitQueries';
export * from './godownQueries';
export * from './groupQueries';
export * from './partnerQueries';
export * from './companySeeder';
export * from './companySelfCheck';

export function executeNamedQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  switch (queryName) {
    // Company Queries
    case 'company:getSettings':
      return getCompanySettingsQuery(db);
    case 'company:saveSettings':
      return saveCompanySettingsQuery(db, params);

    // Entity & Partners
    case 'entity:getProfile':
      return db.prepare('SELECT * FROM entity_profile LIMIT 1').get() || null;
    case 'partners:getAll':
    case 'partner:getAll':
      return getAllPartnersQuery(db);
    case 'partner:getById':
      return getPartnerByIdQuery(db, params?.id);
    case 'partner:insert':
      return insertPartnerQuery(db, params);
    case 'partner:update':
      return updatePartnerQuery(db, params);

    // Ledger Queries
    case 'ledger:getAll':
      return getAllLedgersQuery(db);
    case 'ledger:getById':
      return getLedgerByIdQuery(db, params?.id);
    case 'ledger:getVoucherCount':
      return getLedgerVoucherCountQuery(db, params?.id);
    case 'ledger:insert':
      return insertLedgerQuery(db, params);
    case 'ledger:update':
      return updateLedgerQuery(db, params);
    case 'ledger:delete':
      return deleteLedgerQuery(db, params?.id);

    // Voucher Queries
    case 'voucher:getAll':
      return getAllVouchersQuery(db);
    case 'voucher:getById':
      return getVoucherByIdQuery(db, params?.id);
    case 'voucher:insert':
      return insertVoucherQuery(db, params.voucher, params.entries);
    case 'voucher:cancel':
      return cancelVoucherQuery(db, params.id, params.reason);
    case 'voucher:getPaginated':
      return getVouchersPaginatedQuery(db, params);

    // Stock Queries
    case 'stock:getAll':
      return getAllStockItemsQuery(db);
    case 'stock:getById':
      return getStockItemByIdQuery(db, params?.id);
    case 'stock:insert':
      return insertStockItemQuery(db, params);
    case 'stock:update':
      return updateStockItemQuery(db, params);
    case 'stock:delete':
      return deleteStockItemQuery(db, params?.id);

    // Stock Group Queries
    case 'stockGroup:getAll':
      return getAllStockGroupsQuery(db);
    case 'stockGroup:getById':
      return getStockGroupByIdQuery(db, params?.id);
    case 'stockGroup:getTree':
      return getStockGroupTreeQuery(db);
    case 'stockGroup:insert':
      return insertStockGroupQuery(db, params);
    case 'stockGroup:update':
      return updateStockGroupQuery(db, params);
    case 'stockGroup:delete':
      return deleteStockGroupQuery(db, params?.id);

    // Group Queries
    case 'group:getAll':
      return getAllGroupsQuery(db);
    case 'group:getById':
      return getGroupByIdQuery(db, params?.id);
    case 'group:getSummaryTree':
      return getGroupSummaryTreeQuery(db);
    case 'group:insert':
      return insertGroupQuery(db, params);
    case 'group:update':
      return updateGroupQuery(db, params);
    case 'group:delete':
      return deleteGroupQuery(db, params?.id);

    // Category Queries
    case 'category:getAll':
      return getAllStockCategoriesQuery(db);
    case 'category:getById':
      return getStockCategoryByIdQuery(db, params?.id);
    case 'category:insert':
      return insertStockCategoryQuery(db, params);
    case 'category:update':
      return updateStockCategoryQuery(db, params);
    case 'category:delete':
      return deleteStockCategoryQuery(db, params?.id);

    // Unit Queries
    case 'unit:getAll':
      return getAllUnitsQuery(db);
    case 'unit:getById':
      return getUnitByIdQuery(db, params?.id);
    case 'unit:insert':
      return insertUnitQuery(db, params);
    case 'unit:update':
      return updateUnitQuery(db, params);
    case 'unit:delete':
      return deleteUnitQuery(db, params?.id);

    // Godown Queries
    case 'godown:getAll':
      return getAllGodownsQuery(db);
    case 'godown:getById':
      return getGodownByIdQuery(db, params?.id);
    case 'godown:insert':
      return insertGodownQuery(db, params);
    case 'godown:update':
      return updateGodownQuery(db, params);
    case 'godown:delete':
      return deleteGodownQuery(db, params?.id);
    case 'godown:getOpeningBalances':
      return getItemGodownOpeningBalancesQuery(db, params?.itemId);
    case 'godown:saveOpeningBalances':
      return saveItemGodownOpeningBalancesQuery(db, params?.itemId, params?.balances || []);

    // Audit Log Queries
    case 'audit:getAll':
      return db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 100').all();
    case 'editLog:insert':
      return insertEditLogRowQuery(db, params);
    case 'editLog:getByEntity':
      return getEditLogsByEntityQuery(db, params?.entity_type, params?.entity_id);
    case 'editLog:getRecent':
      return getRecentEditLogsQuery(db, params);
    case 'editLog:verifyChain':
      return verifyEditLogChainQuery(db);

    // Financial Year Queries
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

    // Period Lock Date Queries
    case 'lock:getSettings':
      return getLockSettingsQuery(db);
    case 'lock:setBooksLock':
      return setBooksLockDateQuery(db, params);
    case 'lock:setVoucherTypeLock':
      return setVoucherTypeLockQuery(db, params);
    case 'lock:getOverrideLogs':
      return getLockOverrideLogsQuery(db);

    // Voucher Series Queries
    case 'series:getAll':
      return getAllVoucherSeriesQuery(db);
    case 'series:getById':
      return getVoucherSeriesByIdQuery(db, params?.id);
    case 'series:save':
      return saveVoucherSeriesQuery(db, params);

    // Global Search Queries (Task 6.13)
    case 'search:global':
      return searchGlobalQuery(db, params);
    case 'search:index':
      return indexEntityQuery(db, params);
    case 'search:remove':
      return removeEntityFromIndexQuery(db, params?.refId);

    default:
      throw new Error(`Unknown query name: "${queryName}". Only registered named queries are permitted.`);
  }
}
