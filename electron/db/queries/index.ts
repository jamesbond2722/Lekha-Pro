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

    default:
      throw new Error(`Unknown query name: "${queryName}". Only registered named queries are permitted.`);
  }
}
