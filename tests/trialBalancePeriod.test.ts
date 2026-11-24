import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { postVoucher } from '../electron/engine/postVoucher';

/**
 * The rule the owner asked for: a Trial Balance that starts in June must carry
 * the April and May movement into its opening balance, not drop it.
 */
describe('Trial Balance carries movement before the period into the opening', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1)
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_bank', 'Bank Account', 'grp_bank', 0, 'Dr'),
             ('led_sales', 'Sales A/c', 'grp_sales', 0, 'Cr')
    `).run();

    const post = (date: string, paise: number) =>
      postVoucher(db, {
        voucherTypeId: 'vt_sales',
        voucherType: 'Sales',
        date,
        entries: [
          { ledgerId: 'led_bank', type: 'Dr', amountPaise: paise },
          { ledgerId: 'led_sales', type: 'Cr', amountPaise: paise }
        ]
      });

    post('2024-04-05', 10000); // April: 100.00
    post('2024-05-10', 5000);  // May: 50.00
    post('2024-06-15', 2000);  // June: 20.00
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('June report opens with April plus May, and counts only June as movement', () => {
    const report = generateTrialBalanceReport(db, { fromDate: '2024-06-01', toDate: '2024-06-30' });

    const bank = report.items.find((i) => i.ledgerId === 'led_bank')!;
    const sales = report.items.find((i) => i.ledgerId === 'led_sales')!;

    // Opening = 100 + 50 = 150.00 in paise
    expect(bank.openingPaise).toBe(15000);
    expect(bank.openingType).toBe('Dr');
    expect(sales.openingPaise).toBe(15000);
    expect(sales.openingType).toBe('Cr');

    // Movement = June only = 20.00
    expect(bank.debitPaise).toBe(2000);
    expect(sales.creditPaise).toBe(2000);

    // Closing = 170.00
    expect(bank.closingDrPaise).toBe(17000);
    expect(sales.closingCrPaise).toBe(17000);
    expect(report.isBalanced).toBe(true);
  });

  it('without a start date the whole book is movement from zero', () => {
    const report = generateTrialBalanceReport(db, { toDate: '2024-06-30' });
    const bank = report.items.find((i) => i.ledgerId === 'led_bank')!;
    expect(bank.openingPaise).toBe(0);
    expect(bank.debitPaise).toBe(17000);
    expect(bank.closingDrPaise).toBe(17000);
  });

  it('a period before any voucher shows nothing and is still balanced', () => {
    const report = generateTrialBalanceReport(db, { fromDate: '2024-01-01', toDate: '2024-03-31' });
    expect(report.items).toHaveLength(0);
    expect(report.isBalanced).toBe(true);
  });

  it('a period that ends in May excludes June movement', () => {
    const report = generateTrialBalanceReport(db, { fromDate: '2024-04-01', toDate: '2024-05-31' });
    const bank = report.items.find((i) => i.ledgerId === 'led_bank')!;
    expect(bank.openingPaise).toBe(0);
    expect(bank.debitPaise).toBe(15000);
    expect(bank.closingDrPaise).toBe(15000);
  });
});
