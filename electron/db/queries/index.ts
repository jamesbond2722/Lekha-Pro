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
  insertStockItemQuery 
} from './stockQueries';

export * from './companyQueries';
export * from './ledgerQueries';
export * from './voucherQueries';
export * from './stockQueries';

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

    // Ledger Queries
    case 'ledger:getAll':
      return getAllLedgersQuery(db);
    case 'ledger:getById':
      return getLedgerByIdQuery(db, params?.id);
    case 'ledger:insert':
      return insertLedgerQuery(db, params);
    case 'ledger:update':
      return updateLedgerQuery(db, params);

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

    // Group Queries
    case 'group:getAll':
      return db.prepare('SELECT * FROM account_groups ORDER BY name ASC').all();
    case 'group:insert':
      return db.prepare(`
        INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default)
        VALUES (@id, @name, @parent_group_id, @nature, @affects_gross_profit, 1)
      `).run({
        id: params.id,
        name: params.name,
        parent_group_id: params.parent_group_id ?? null,
        nature: params.nature,
        affects_gross_profit: params.affects_gross_profit ? 1 : 0
      });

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
