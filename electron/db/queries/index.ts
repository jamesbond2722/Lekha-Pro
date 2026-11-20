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

export * from './companyQueries';
export * from './ledgerQueries';
export * from './voucherQueries';
export * from './stockQueries';
export * from './stockGroupQueries';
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

    // Unit Queries
    case 'unit:getAll':
      return db.prepare('SELECT * FROM units ORDER BY name ASC').all();
    case 'unit:insert':
      return db.prepare(`
        INSERT INTO units (id, name, symbol, decimal_places)
        VALUES (@id, @name, @symbol, @decimal_places)
      `).run({
        id: params.id,
        name: params.name,
        symbol: params.symbol,
        decimal_places: params.decimal_places || 0
      });

    // Audit Log Queries
    case 'audit:getAll':
      return db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 100').all();

    default:
      throw new Error(`Unknown query name: "${queryName}". Only registered named queries are permitted.`);
  }
}
