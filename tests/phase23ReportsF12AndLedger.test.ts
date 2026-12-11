/**
 * LekhaPro: Phase 23 Backend & Pure Logic Tests
 * Covers Ledger Statement + Monthly Summary engine, Trial Balance includeZero + grouping,
 * multi-criteria AND/OR filter engine, and scaled Indian Rupee formatting.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateFullLedgerStatement } from '../electron/engine/reports/ledgerStatementEngine';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { buildTrialBalanceGroups } from '../src/shared/trialBalanceGrouping';
import { matchesMultiFilter, type MultiFilterSpec } from '../src/shared/reportMultiFilter';
import { formatScaledPaise } from '../src/utils/formatters';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';

describe('Phase 23: Full Ledger Engine, TB Grouping, Multi-Filter & Scaling', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`
      INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'Neha Traders', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature)
      VALUES ('grp_cash', 'Cash-in-Hand', 'Asset'),
             ('grp_debtors', 'Sundry Debtors', 'Asset'),
             ('grp_sales', 'Sales Accounts', 'Income')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_cash', 'Cash', 'grp_cash', 100000, 'Dr'),
             ('led_party', 'Aarav Stores', 'grp_debtors', 0, 'Dr'),
             ('led_idle', 'Petty Cash', 'grp_cash', 0, 'Dr'),
             ('led_sales', 'Sales', 'grp_sales', 0, 'Cr')
    `).run();
  });

  it('23.1: generates full ledger statement with opposite particulars, running balance, and monthly summary', () => {
    postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'SL-001',
      date: '2026-04-10',
      narration: 'April invoice',
      entries: [
        { ledgerId: 'led_party', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 500000 }
      ]
    });
    postVoucher(db, {
      voucherType: 'Receipt',
      voucherNumber: 'RC-001',
      date: '2026-05-05',
      narration: 'Part cash received',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 200000 },
        { ledgerId: 'led_party', type: 'Cr', amountPaise: 200000 }
      ]
    });

    const stmt = generateFullLedgerStatement(db, { ledgerId: 'led_party', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(stmt.ledger?.name).toBe('Aarav Stores');
    expect(stmt.rows).toHaveLength(2);
    expect(stmt.rows[0].particulars).toBe('Sales');
    expect(stmt.rows[0].runningBalancePaise).toBe(500000);
    expect(stmt.rows[1].particulars).toBe('Cash');
    expect(stmt.rows[1].runningBalancePaise).toBe(300000);
    expect(stmt.closingPaise).toBe(300000);

    const apr = stmt.monthly.find((m) => m.monthKey === '2026-04');
    const may = stmt.monthly.find((m) => m.monthKey === '2026-05');
    expect(apr?.debitPaise).toBe(500000);
    expect(may?.creditPaise).toBe(200000);
    expect(may?.closingPaise).toBe(300000);
  });

  it('23.2: Trial Balance includeZero and group summary aggregation stay exact', () => {
    const withoutZero = generateTrialBalanceReport(db, { toDate: '2027-03-31', includeZero: false });
    const withZero = generateTrialBalanceReport(db, { toDate: '2027-03-31', includeZero: true });
    expect(withoutZero.items.some((i) => i.ledgerId === 'led_idle')).toBe(false);
    expect(withZero.items.some((i) => i.ledgerId === 'led_idle')).toBe(true);

    const groups = buildTrialBalanceGroups(withZero.items, 'alpha_asc');
    const cashGrp = groups.find((g) => g.groupName === 'Cash-in-Hand');
    expect(cashGrp?.closingDrPaise).toBe(100000);
    expect(cashGrp?.ledgers).toHaveLength(2);
  });

  it('23.3: evaluates AND / OR multi-criteria filters, integer scaling, and shortcut table without conflicts', () => {
    const rows = [
      { name: 'Pune Traders', group: 'Sundry Debtors', amount: 1500000 },
      { name: 'Mumbai Traders', group: 'Sundry Debtors', amount: 400000 },
      { name: 'Office Rent', group: 'Indirect Expenses', amount: 2500000 }
    ];
    const spec: MultiFilterSpec = {
      quickText: '',
      combinator: 'AND',
      hideZero: true,
      rules: [
        { id: '1', field: 'group', operator: 'contains', value: 'Debtor' },
        { id: '2', field: 'amount', operator: 'gt', value: '10000' }
      ]
    };
    const matched = rows.filter((r) =>
      matchesMultiFilter(r, spec, (x) => ({ particulars: x.name, group: x.group, amountPaise: x.amount, isZero: x.amount === 0 }))
    );
    expect(matched.map((m) => m.name)).toEqual(['Pune Traders']);

    expect(formatScaledPaise(15000000, 'lakhs', false)).toBe('1.50');
    expect(formatScaledPaise(15000000, 'actual', true)).toBe('₹1,50,000.00');
    expect(detectShortcutConflicts()).toEqual([]);
  });
});
