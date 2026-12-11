/**
 * LekhaPro: Phase 18 Backend Engine Tests (Accounting Controls & Budgets vs Actual)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { createCostCategory, createCostCentre, getBudgetVsActual, setBudget } from '../electron/engine/vouchers/costCentreEngine';
import { deleteBudget, listBudgetsWithActuals } from '../electron/engine/vouchers/budgetEngine';
import { checkCreditLimit, checkNegativeCash, checkNegativeStock } from '../electron/engine/vouchers/voucherControls';

describe('Phase 18: Accounting Controls & Budgets Engine', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_exp', 'Indirect Expenses', 'Expense'),
        ('grp_cash', 'Cash-in-Hand', 'Asset'),
        ('grp_debtors', 'Sundry Debtors', 'Asset');
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, credit_limit_paise) VALUES
        ('led_rent', 'Office Rent', 'grp_exp', 0, 'Dr', 0),
        ('led_cash', 'Cash', 'grp_cash', 100000, 'Dr', 0),
        ('led_cust', 'Alpha Retail', 'grp_debtors', 0, 'Dr', 500000);
    `).run();

    db.prepare(`
      INSERT INTO units (id, symbol, name, formal_name) VALUES
        ('unit_nos', 'Nos', 'Numbers', 'Numbers');
    `).run();

    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli) VALUES
        ('item_steel', 'Steel Rod', 'unit_nos', '7214', 5000);
    `).run();

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method) VALUES
        ('vt_pmt', 'Payment', 'Payment', 'Auto'),
        ('vt_sls', 'Sales', 'Sales', 'Auto');
    `).run();
  });

  it('18.1: Budgets support ledger, group, and cost centre scopes, listing and deletion', () => {
    const cat = createCostCategory(db, { name: 'Branches' });
    const cc = createCostCentre(db, { categoryId: cat.id, name: 'Pune Branch', kind: 'branch' });

    setBudget(db, { scope: 'ledger', refId: 'led_rent', fyId: 'fy_2026_27', period: 'Annual', amountPaise: 1200000 });
    setBudget(db, { scope: 'group', refId: 'grp_exp', fyId: 'fy_2026_27', period: 'Annual', amountPaise: 2000000 });
    setBudget(db, { scope: 'cost_centre', refId: cc.id, fyId: 'fy_2026_27', period: 'Annual', amountPaise: 500000 });

    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_rent1', 'vt_pmt', 'payment', 'PMT-001', '2026-05-01', 1500000)
    `).run();
    db.prepare(`
      INSERT INTO voucher_entries (id, voucher_id, ledger_id, type, amount_paise, entry_index)
      VALUES ('ve1', 'v_rent1', 'led_rent', 'Dr', 1500000, 0), ('ve2', 'v_rent1', 'led_cash', 'Cr', 1500000, 1)
    `).run();

    const grpBva = getBudgetVsActual(db, { scope: 'group', refId: 'grp_exp', fyId: 'fy_2026_27' });
    expect(grpBva.budgetedPaise).toBe(2000000);
    expect(grpBva.actualPaise).toBe(1500000);
    expect(grpBva.variancePaise).toBe(500000);

    const rows = listBudgetsWithActuals(db, 'fy_2026_27');
    expect(rows).toHaveLength(3);
    const rentRow = rows.find((r) => r.refId === 'led_rent');
    expect(rentRow?.targetName).toBe('Office Rent');
    expect(rentRow?.variancePaise).toBe(-300000);
    expect(rentRow?.utilizationPct).toBe(125);

    const del = deleteBudget(db, rentRow!.id);
    expect(del.deleted).toBe(true);
    expect(listBudgetsWithActuals(db, 'fy_2026_27')).toHaveLength(2);
  });

  it('18.2: Detects negative cash, negative stock, and party credit limit exceeded', () => {
    const negCash = checkNegativeCash(db, { ledgerId: 'led_cash', withdrawingAmountPaise: 150000 });
    expect(negCash.willBeNegative).toBe(true);
    expect(negCash.currentBalancePaise).toBe(100000);
    expect(negCash.projectedBalancePaise).toBe(-50000);

    const negStock = checkNegativeStock(db, { itemId: 'item_steel', outgoingQtyMilli: 8000 });
    expect(negStock.willBeNegative).toBe(true);
    expect(negStock.currentStockMilli).toBe(5000);

    const credit = checkCreditLimit(db, { partyLedgerId: 'led_cust', newBillAmountPaise: 600000 });
    expect(credit.creditLimitExceeded).toBe(true);
    expect(credit.creditLimitPaise).toBe(500000);
  });
});
