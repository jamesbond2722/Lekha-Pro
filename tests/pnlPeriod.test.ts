import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';
import { postVoucher } from '../electron/engine/postVoucher';

/**
 * Two rules an accountant checks first:
 *  - a Profit and Loss account covers a PERIOD (June shows June only);
 *  - a Balance Sheet shows profit TO DATE (it includes April and May).
 */
describe('Profit and Loss covers the period, Balance Sheet shows profit to date', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto'),
             ('vt_payment', 'Payment', 'Payment', 'Auto')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1),
             ('grp_purchase', 'Purchase Accounts', 'Expense', 1, 1),
             ('grp_indirect_exp', 'Indirect Expenses', 'Expense', 0, 1),
             ('grp_capital', 'Capital Account', 'Liability', 0, 1)
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_bank', 'Bank Account', 'grp_bank', 0, 'Dr'),
             ('led_sales', 'Sales', 'grp_sales', 0, 'Cr'),
             ('led_purchase', 'Purchases', 'grp_purchase', 0, 'Dr'),
             ('led_rent', 'Rent', 'grp_indirect_exp', 0, 'Dr'),
             ('led_capital', 'Owner Capital', 'grp_capital', 0, 'Cr')
    `).run();

    const sale = (date: string, paise: number) =>
      postVoucher(db, {
        voucherTypeId: 'vt_sales',
        voucherType: 'Sales',
        date,
        entries: [
          { ledgerId: 'led_bank', type: 'Dr', amountPaise: paise },
          { ledgerId: 'led_sales', type: 'Cr', amountPaise: paise }
        ]
      });

    const payRent = (date: string, paise: number) =>
      postVoucher(db, {
        voucherTypeId: 'vt_payment',
        voucherType: 'Payment',
        date,
        entries: [
          { ledgerId: 'led_rent', type: 'Dr', amountPaise: paise },
          { ledgerId: 'led_bank', type: 'Cr', amountPaise: paise }
        ]
      });

    sale('2024-04-10', 100000); // April sales 1,000.00
    sale('2024-05-12', 50000);  // May sales 500.00
    sale('2024-06-15', 20000);  // June sales 200.00
    payRent('2024-06-20', 10000); // June rent 100.00
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('a June P&L shows only June income and expenses', () => {
    const june = generateProfitAndLossReport(db, { fromDate: '2024-06-01', toDate: '2024-06-30' });
    expect(june.salesTotalPaise).toBe(20000);
    expect(june.indirectExpensesPaise).toBe(10000);
    expect(june.grossProfitPaise).toBe(20000);
    expect(june.netProfitPaise).toBe(10000);
  });

  it('an April to June P&L adds the whole quarter', () => {
    const quarter = generateProfitAndLossReport(db, { fromDate: '2024-04-01', toDate: '2024-06-30' });
    expect(quarter.salesTotalPaise).toBe(170000);
    expect(quarter.indirectExpensesPaise).toBe(10000);
    expect(quarter.netProfitPaise).toBe(160000);
  });

  it('a balance sheet as at 30 June shows the profit to date, not just June', () => {
    const bs = generateBalanceSheetReport(db, { toDate: '2024-06-30' });
    expect(bs.liabilities.netProfitPaise).toBe(160000);
    expect(bs.assets.bankAccountsPaise).toBe(160000);
    expect(bs.isBalanced).toBe(true);
  });

  it('a balance sheet as at 31 May balances too', () => {
    const bs = generateBalanceSheetReport(db, { toDate: '2024-05-31' });
    expect(bs.liabilities.netProfitPaise).toBe(150000);
    expect(bs.assets.bankAccountsPaise).toBe(150000);
    expect(bs.isBalanced).toBe(true);
  });
});
