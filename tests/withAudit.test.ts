import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { insertVoucherQuery, cancelVoucherQuery } from '../electron/db/queries/voucherQueries';
import { insertLedgerQuery, updateLedgerQuery } from '../electron/db/queries/ledgerQueries';
import { insertStockItemQuery, updateStockItemQuery } from '../electron/db/queries/stockQueries';
import {
  getEditLogsByEntityQuery,
  verifyEditLogChainQuery
} from '../electron/db/queries/editLogQueries';
import { withAudit } from '../electron/engine/audit/withAudit';

describe('Task 6.3: withAudit Interceptor Wrapper Integration', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    // Seed voucher type and units
    db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto')
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places)
      VALUES ('u_pcs', 'Pieces', 'Pcs', 'PIECES', 0)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_sales', 'Sales Accounts', 'Income', 1, 1),
             ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 1)
    `).run();

    // Seed test ledgers
    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_debtor_1', 'Customer A', 'grp_debtors', 0, 'Dr'),
             ('led_sales_1', 'Domestic Sales A', 'grp_sales', 0, 'Cr')
    `).run();
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('voucher save path automatically records CREATE edit log row', () => {
    // Create ledgers
    const l1 = insertLedgerQuery(db, {
      id: 'led_debtor_b',
      name: 'Customer B',
      group_id: 'grp_debtors',
      opening_balance_paise: 0,
      opening_balance_type: 'Dr'
    });

    const l2 = insertLedgerQuery(db, {
      id: 'led_sales_b',
      name: 'Domestic Sales B',
      group_id: 'grp_sales',
      opening_balance_paise: 0,
      opening_balance_type: 'Cr'
    });

    // Post voucher
    const vch = insertVoucherQuery(
      db,
      {
        id: 'vch_audit_1',
        voucher_type_id: 'vt_sales',
        voucher_type: 'Sales',
        voucher_number: 'INV/2026/001',
        date: '2026-11-20',
        party_ledger_id: l1.id,
        is_interstate: false,
        total_paise: 100000,
        subtotal_paise: 100000,
        cgst_paise: 0,
        sgst_paise: 0,
        igst_paise: 0,
        round_off_paise: 0,
        is_cancelled: false
      },
      [
        { id: 've_1', entry_index: 0, ledger_id: l1.id, type: 'Dr', amount_paise: 100000 },
        { id: 've_2', entry_index: 1, ledger_id: l2.id, type: 'Cr', amount_paise: 100000 }
      ]
    );

    expect(vch.id).toBe('vch_audit_1');

    // Verify audit log row
    const logs = getEditLogsByEntityQuery(db, 'voucher', 'vch_audit_1');
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe('CREATE');
    expect(logs[0].version_number).toBe(1);
    expect(logs[0].prev_hash).toBeNull();
    expect(logs[0].row_hash).toBeTruthy();

    const currSnapshot = JSON.parse(logs[0].curr_snapshot_json!);
    expect(currSnapshot.total_paise).toBe(100000);
    expect(currSnapshot.entries).toHaveLength(2);
  });

  it('voucher cancellation automatically records CANCEL edit log row with chained hash', () => {
    // Post voucher
    insertVoucherQuery(
      db,
      {
        id: 'vch_audit_2',
        voucher_type_id: 'vt_sales',
        voucher_type: 'Sales',
        voucher_number: 'INV/2026/002',
        date: '2026-11-20',
        total_paise: 50000,
        is_cancelled: false
      },
      [
        { id: 've_3', entry_index: 0, ledger_id: 'led_debtor_1', type: 'Dr', amount_paise: 50000 },
        { id: 've_4', entry_index: 1, ledger_id: 'led_sales_1', type: 'Cr', amount_paise: 50000 }
      ]
    );

    // Cancel voucher
    cancelVoucherQuery(db, 'vch_audit_2', 'Duplicate entry');

    const logs = getEditLogsByEntityQuery(db, 'voucher', 'vch_audit_2');
    expect(logs).toHaveLength(2);
    expect(logs[0].action).toBe('CREATE');
    expect(logs[1].action).toBe('CANCEL');
    expect(logs[1].version_number).toBe(2);
    expect(logs[1].prev_hash).toBe(logs[0].row_hash); // Chained
    expect(logs[1].reason).toBe('Duplicate entry');

    // Chain verification must pass
    expect(verifyEditLogChainQuery(db).isValid).toBe(true);
  });

  it('ledger alter automatically records ALTER edit log row with exact changed fields', () => {
    const created = insertLedgerQuery(db, {
      id: 'led_audit_alter',
      name: 'Supplier XYZ',
      group_id: 'grp_debtors',
      opening_balance_paise: 10000,
      opening_balance_type: 'Dr',
      phone: '9876543210'
    });

    // Alter phone and credit period
    updateLedgerQuery(db, {
      id: 'led_audit_alter',
      phone: '9999988888',
      credit_period_days: 30
    });

    const logs = getEditLogsByEntityQuery(db, 'ledger', 'led_audit_alter');
    expect(logs).toHaveLength(2);
    expect(logs[0].action).toBe('CREATE');
    expect(logs[1].action).toBe('ALTER');
    expect(logs[1].version_number).toBe(2);
    expect(logs[1].prev_hash).toBe(logs[0].row_hash);

    const changes = JSON.parse(logs[1].changed_fields_json!);
    expect(changes.phone).toEqual({ before: '9876543210', after: '9999988888' });
    expect(changes.credit_period_days).toEqual({ before: 0, after: 30 });
  });

  it('rolls back business write if withAudit transaction fails', () => {
    // Attempt withAudit where operation throws
    expect(() => {
      withAudit({
        db,
        entityType: 'ledger',
        entityId: 'led_fail_test',
        loadBefore: () => null,
        operation: () => {
          db.prepare("INSERT INTO ledgers (id, name, group_id) VALUES ('led_fail_test', 'Fail Co', 'grp_sales')").run();
          throw new Error('Forced error mid-transaction');
        },
        loadAfter: () => null
      });
    }).toThrow(/Forced error mid-transaction/);

    // Verify neither ledger nor audit log was committed
    const ledger = db.prepare("SELECT * FROM ledgers WHERE id = 'led_fail_test'").get();
    expect(ledger).toBeUndefined();

    const logs = getEditLogsByEntityQuery(db, 'ledger', 'led_fail_test');
    expect(logs).toHaveLength(0);
  });
});
