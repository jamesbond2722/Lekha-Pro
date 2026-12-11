import type { SqliteDatabase } from '../types';
import { getCompanySettingsQuery, saveCompanySettingsQuery, saveInventoryPolicyQuery } from './companyQueries';
import { repairStockInHandOpeningBalance } from '../../engine/tallyOpeningSyncHelper';
import {
  getAllLedgersQuery,
  getLedgerByIdQuery,
  getLedgerVoucherCountQuery,
  insertLedgerQuery,
  updateLedgerQuery,
  deleteLedgerQuery
} from './ledgerQueries';
import {
  getAllPartnersQuery,
  getPartnerByIdQuery,
  insertPartnerQuery,
  updatePartnerQuery
} from './partnerQueries';
import {
  planLedgerRenames,
  applyLedgerRenames,
  planUnusedLedgers,
  removeUnusedLedgers
} from './ledgerCleanupQueries';
import {
  getAllVouchersQuery,
  getVoucherByIdQuery,
  getVouchersPaginatedQuery,
  insertVoucherQuery,
  cancelVoucherQuery
} from './voucherQueries';
import {
  getAllStockItemsQuery,
  getStockItemByIdQuery,
  findStockItemByBarcodeQuery,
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
  deleteGroupQuery,
  getGroupSummaryTreeQuery
} from './groupQueries';
import {
  getGroupImpactQuery,
  getStatementLinesForMappingQuery
} from './groupHierarchyHelper';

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
import { executeDomainQuery } from './domainQueryRouter';
import {
  getAllVoucherSeriesQuery,
  getVoucherSeriesByIdQuery,
  saveVoucherSeriesQuery,
  getNextVoucherNumberQuery,
  getVoucherNumberGapsQuery
} from './seriesQueries';

export * from './companyQueries';
export * from './ledgerQueries';
export * from './ledgerCleanupQueries';
export * from './voucherQueries';
export * from './stockQueries';
export * from './stockGroupQueries';
export * from './categoryQueries';
export * from './unitQueries';
export * from './godownQueries';
export * from './groupQueries';
export {
  getAllPartnersQuery,
  getPartnerByIdQuery,
  insertPartnerQuery,
  updatePartnerQuery
} from './partnerQueries';
export * from './companySeeder';
export * from './companySelfCheck';
export * from './domainQueryRouter';
export * from './featureQueries';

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
    case 'company:saveInventoryPolicy':
      return saveInventoryPolicyQuery(db, params || {});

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
    case 'ledger:planRenames':
      return planLedgerRenames(db);
    case 'ledger:applyRenames':
      return applyLedgerRenames(db, params?.ids);
    case 'ledger:planUnused':
      return planUnusedLedgers(db, params?.templatesDir);
    case 'ledger:removeUnused':
      return removeUnusedLedgers(db, params?.ids || [], params?.templatesDir);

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
    case 'stock:findByBarcode':
      return findStockItemByBarcodeQuery(db, params?.code);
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
    case 'group:getImpact':
      return getGroupImpactQuery(db, params?.id);
    case 'group:getStatementLines':
      return getStatementLinesForMappingQuery(db);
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

    // Voucher series (numbering is owned by the engine)
    case 'series:getAll':
      return getAllVoucherSeriesQuery(db);
    case 'series:getById':
      return getVoucherSeriesByIdQuery(db, params?.id);
    case 'series:save':
      return saveVoucherSeriesQuery(db, params);
    case 'series:getNext':
      return getNextVoucherNumberQuery(db, params);
    case 'series:getGaps':
      return getVoucherNumberGapsQuery(db, params?.seriesId);

    // Series + Repair Helpers
    case 'reports:repairStockOpening':
      return repairStockInHandOpeningBalance(db);

    default: {
      const domainResult = executeDomainQuery(db, queryName, params);
      if (domainResult !== undefined) {
        return domainResult;
      }
      throw new Error(`Unknown query name: "${queryName}". Only registered named queries are permitted.`);
    }
  }
}
