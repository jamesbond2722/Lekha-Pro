import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  performYearEndPreCheck,
  executeYearEndClosing,
  reopenFinancialYear
} from '../electron/engine/yearEndClosing';
import {
  getAllFinancialYearsQuery,
  getActiveFinancialYearQuery,
  getLedgerFyOpeningQuery
} from '../electron/db/queries/financialYearQueries';
import { getEditLogsByEntityQuery } from '../electron/db/queries/editLogQueries';

describe('Task 6.5: Financial Years and Year-End Closing Engine', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto'),
             ('vt_payment', 'Payment', 'Payment', 'Auto')
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places)
      VALUES ('u_pcs', 'Pieces', 'Pcs', 'PIECES', 0)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO godowns (id, name, is_default)
      VALUES ('godown_main', 'Main Godown', 1)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_capital', 'Capital Account', 'Liability', 0, 1),
             ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1),
             ('grp_indirect_exp', 'Indirect Expenses', 'Expense', 0, 1),
             ('grp_suspense', 'Suspense A/c', 'Liability', 0, 1)
    `).run();
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('verifies financial_years table and default seeded FY', () => {
    const fys = getAllFinancialYearsQuery(db);
    expect(fys.length).toBeGreaterThanOrEqual(1);

    const activeFy = getActiveFinancialYearQuery(db);
    expect(activeFy).not.toBeNull();
    expect(activeFy?.id).toBe('fy_2024_25');
    expect(activeFy?.status).toBe('open');
    expect(activeFy?.start_date).toBe('2024-04-01');
    expect(activeFy?.end_date).toBe('2025-03-31');
  });

  it('runs pre-closing health checks for negative stock and suspense accounts', () => {
    // 1. Initial pre-check should pass with default data
    const res1 = performYearEndPreCheck(db, 'fy_2024_25');
    expect(res1.canClose).toBe(true);
    expect(res1.checks.find((c) => c.code === 'NEGATIVE_STOCK')?.status).toBe('PASS');
    expect(res1.checks.find((c) => c.code === 'SUSPENSE_BALANCE')?.status).toBe('PASS');

    // 2. Add an item with negative opening stock
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise)
      VALUES ('item_neg', 'Negative Item', 'u_pcs', '8471', -5000, 10000, -50000)
    `).run();

    const res2 = performYearEndPreCheck(db, 'fy_2024_25');
    const negStock = res2.checks.find((c) => c.code === 'NEGATIVE_STOCK');
    expect(negStock?.status).toBe('WARN');
    expect(negStock?.count).toBe(1);

    // 3. Add a suspense account balance
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_suspense', 'Suspense Ledger', 'grp_suspense', 250000, 'Dr')
    `).run();

    const res3 = performYearEndPreCheck(db, 'fy_2024_25');
    const suspCheck = res3.checks.find((c) => c.code === 'SUSPENSE_BALANCE');
    expect(suspCheck?.status).toBe('WARN');
  });

  it('executes year-end closing, carries forward balance sheet openings and transfers profit to capital', () => {
    // 1. Setup Capital ledger (Liability) and Bank ledger (Asset)
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_cap_1', 'Owner Capital', 'grp_capital', 1000000, 'Cr')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_bank_1', 'HDFC Bank', 'grp_bank', 1000000, 'Dr')
    `).run();

    // 2. Setup Sales ledger (Income) and Rent ledger (Expense)
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_sales_1', 'Domestic Sales', 'grp_sales', 0, 'Cr')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_rent_1', 'Office Rent', 'grp_indirect_exp', 0, 'Dr')
    `).run();

    // 3. Post a Sale voucher (₹5,000 income) and Expense voucher (₹2,000 expense) -> Net Profit ₹3,000 (300000 paise)
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, narration, is_cancelled)
      VALUES ('v_sale_1', 'vt_sales', 'Sales', 'S-001', '2024-06-15', 'Sales entry', 0)
    `).run();
    db.prepare(`
      INSERT INTO voucher_entries (id, voucher_id, ledger_id, amount_paise, type, entry_index)
      VALUES ('ve_1', 'v_sale_1', 'led_bank_1', 500000, 'Dr', 0),
             ('ve_2', 'v_sale_1', 'led_sales_1', 500000, 'Cr', 1)
    `).run();

    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, narration, is_cancelled)
      VALUES ('v_rent_1', 'vt_payment', 'Payment', 'P-001', '2024-07-20', 'Rent payment', 0)
    `).run();
    db.prepare(`
      INSERT INTO voucher_entries (id, voucher_id, ledger_id, amount_paise, type, entry_index)
      VALUES ('ve_3', 'v_rent_1', 'led_rent_1', 200000, 'Dr', 0),
             ('ve_4', 'v_rent_1', 'led_bank_1', 200000, 'Cr', 1)
    `).run();

    // 4. Setup Stock Item
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise)
      VALUES ('item_raw', 'Raw Material', 'u_pcs', '8471', 10000, 5000, 50000)
    `).run();

    // 5. Execute year end closing
    const closeResult = executeYearEndClosing(db, {
      currentFyId: 'fy_2024_25',
      nextFyId: 'fy_2025_26',
      nextFyLabel: 'FY 2025-26',
      nextFyStartDate: '2025-04-01',
      nextFyEndDate: '2026-03-31',
      capitalLedgerId: 'led_cap_1',
      reason: 'Statutory Year End Closing FY24-25'
    });

    expect(closeResult.success).toBe(true);
    expect(closeResult.nextFyId).toBe('fy_2025_26');

    // 6. Verify current FY is closed
    const currentFy = db.prepare('SELECT * FROM financial_years WHERE id = ?').get('fy_2024_25') as any;
    expect(currentFy.status).toBe('closed');
    expect(currentFy.closed_at).not.toBeNull();

    // 7. Verify next FY is open
    const nextFy = db.prepare('SELECT * FROM financial_years WHERE id = ?').get('fy_2025_26') as any;
    expect(nextFy.status).toBe('open');
    expect(nextFy.label).toBe('FY 2025-26');

    // 8. Verify carried-forward openings in ledger_fy_opening
    const carriedOpenings = getLedgerFyOpeningQuery(db, 'fy_2025_26');
    expect(carriedOpenings.length).toBeGreaterThan(0);

    // Bank had 1,000,000 Dr + 500,000 Dr - 200,000 Cr = 1,300,000 Dr
    const bankOpening = carriedOpenings.find((o) => o.ledger_id === 'led_bank_1');
    expect(bankOpening).toBeDefined();
    expect(bankOpening?.amount_paise).toBe(1300000);
    expect(bankOpening?.dr_cr).toBe('Dr');

    // Capital had 1,000,000 Cr + 300,000 Net Profit = 1,300,000 Cr
    const capOpening = carriedOpenings.find((o) => o.ledger_id === 'led_cap_1');
    expect(capOpening).toBeDefined();
    expect(capOpening?.amount_paise).toBe(1300000);
    expect(capOpening?.dr_cr).toBe('Cr');

    // Balance Sheet equality Dr == Cr
    const totalDr = carriedOpenings.filter((o) => o.dr_cr === 'Dr').reduce((s, o) => s + o.amount_paise, 0);
    const totalCr = carriedOpenings.filter((o) => o.dr_cr === 'Cr').reduce((s, o) => s + o.amount_paise, 0);
    expect(totalDr).toBe(totalCr);

    // 9. Verify Stock openings carried forward
    const stockOpenings = db.prepare('SELECT * FROM stock_fy_opening WHERE fy_id = ?').all('fy_2025_26') as any[];
    expect(stockOpenings.length).toBeGreaterThanOrEqual(1);
    const rawStock = stockOpenings.find((s) => s.item_id === 'item_raw');
    expect(rawStock?.qty_milli).toBe(10000);
    expect(rawStock?.value_paise).toBe(50000);

    // 10. Verify audit log entry
    const logs = getEditLogsByEntityQuery(db, 'financial_year', 'fy_2024_25');
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('LOCK');
    expect(logs[0].reason).toContain('Statutory Year End Closing');
  });

  it('allows reopening a closed year and records UNLOCK audit entry', () => {
    // First close the year
    executeYearEndClosing(db, {
      currentFyId: 'fy_2024_25',
      nextFyId: 'fy_2025_26',
      nextFyLabel: 'FY 2025-26',
      nextFyStartDate: '2025-04-01',
      nextFyEndDate: '2026-03-31'
    });

    // Reopen the year
    const reopened = reopenFinancialYear(
      db,
      'fy_2024_25',
      'Auditor adjustment entry required',
      'auditor_shohit'
    );
    expect(reopened).toBe(true);

    const fyAfter = db.prepare('SELECT * FROM financial_years WHERE id = ?').get('fy_2024_25') as any;
    expect(fyAfter.status).toBe('open');
    expect(fyAfter.closed_at).toBeNull();

    // Verify audit log has LOCK then UNLOCK
    const logs = getEditLogsByEntityQuery(db, 'financial_year', 'fy_2024_25');
    expect(logs.length).toBe(2);
    expect(logs[0].action).toBe('LOCK');
    expect(logs[0].version_number).toBe(1);
    expect(logs[1].action).toBe('UNLOCK');
    expect(logs[1].version_number).toBe(2);
    expect(logs[1].reason).toBe('Auditor adjustment entry required');
  });
});
