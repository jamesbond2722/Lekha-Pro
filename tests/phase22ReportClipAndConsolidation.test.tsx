// @vitest-environment jsdom
import React from 'react';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { generateFullLedgerStatement } from '../electron/engine/reports/ledgerStatementEngine';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { LedgerStatementView } from '../src/components/reports/LedgerStatementView';
import { ReportConfigProvider } from '../src/context/ReportConfigContext';

const { mockStatementResult } = vi.hoisted(() => ({
  mockStatementResult: {
    ledger: { id: 'led_sales_18', name: 'GST STATE SAIES @18%', groupName: 'Sales Accounts', nature: 'Income' },
    openingPaise: 0,
    totalDrPaise: 0,
    totalCrPaise: 983200,
    closingPaise: -983200,
    rows: [
      {
        id: 'vch_1594', date: '2026-03-31', voucherNumber: '1594', voucherType: 'Sales',
        particulars: 'Cash', narration: null, isOptional: false,
        entriesSummary: 'Cash (Dr) • GST STATE SAIES @18% (Cr)', billRefsSummary: '',
        debitPaise: 0, creditPaise: 437600, runningBalancePaise: -437600
      },
      {
        id: 'vch_1595', date: '2026-03-31', voucherNumber: '1595', voucherType: 'Sales',
        particulars: 'Cash', narration: null, isOptional: false,
        entriesSummary: 'Cash (Dr) • GST STATE SAIES @18% (Cr) | Items: 15wt MB Panel (3 PCS)', billRefsSummary: '',
        debitPaise: 0, creditPaise: 545600, runningBalancePaise: -983200
      }
    ],
    monthly: []
  }
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'M.S.AGENCIES - (from 1-Apr-25)', financialYearStart: '2025-04-01' },
    ledgers: [
      { id: 'led_sales_18', name: 'GST STATE SAIES @18%', groupId: 'grp_sales', groupName: 'Sales Accounts', openingBalancePaise: 0, openingBalanceType: 'Cr' }
    ],
    vouchers: [],
    activeTab: { id: 'tab_led', metadata: { ledgerId: 'led_sales_18', ledgerName: 'GST STATE SAIES @18%' } },
    closeActiveTab: vi.fn(),
    openVoucherModal: vi.fn(),
    currentDate: '2026-03-31',
    periodFrom: '2025-04-01',
    periodTo: '2026-03-31',
    setIsPeriodModalOpen: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  delete (window as any).lekhaDb;
});

describe('Phase 22: Consolidated Ledger Vouchers, Zero-Clip Report Shells & Line Hide/Restore', () => {
  it('consolidates legacy un-consolidated 13-row voucher_entries per voucher and simplifies Particulars', () => {
    const db = new Database(':memory:') as unknown as SqliteDatabase;
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`
      INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'M.S.AGENCIES', 'Karnataka', '29', '2025-04-01', '2026-03-31', '2025-04-01')
    `).run();
    db.prepare(`
      INSERT INTO account_groups (id, name, nature)
      VALUES ('grp_cash', 'Cash-in-Hand', 'Asset'),
             ('grp_sales', 'Sales Accounts', 'Income'),
             ('grp_duties', 'Duties & Taxes', 'Liability')
    `).run();
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_cash', 'Cash', 'grp_cash', 0, 'Dr'),
             ('led_sales_18', 'GST STATE SAIES @18%', 'grp_sales', 0, 'Cr'),
             ('led_cgst', 'CGST @9%', 'grp_duties', 0, 'Cr'),
             ('led_sgst', 'SGST@9%', 'grp_duties', 0, 'Cr'),
             ('led_ro', 'ROUND OFF', 'grp_duties', 0, 'Dr')
    `).run();

    // Seed voucher 1594 (2 item allocations) and 1595 (13 split Cr allocations + Round Off)
    db.prepare(`INSERT INTO voucher_types (id, name, category) VALUES ('vt_sales', 'Sales', 'Sales')`).run();
    db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise, is_cancelled) VALUES ('v_1594', 'vt_sales', 'Sales', '1594', '2026-03-31', 'led_cash', 437600, 0)`).run();
    db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise) VALUES ('e1', 'v_1594', 0, 'led_cash', 'Dr', 437600), ('e2', 'v_1594', 1, 'led_sales_18', 'Cr', 90000), ('e3', 'v_1594', 2, 'led_sales_18', 'Cr', 347600)`).run();

    db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise, is_cancelled) VALUES ('v_1595', 'vt_sales', 'Sales', '1595', '2026-03-31', 'led_cash', 643800, 0)`).run();
    db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise) VALUES ('f0', 'v_1595', 0, 'led_cash', 'Dr', 643800), ('fro', 'v_1595', 1, 'led_ro', 'Dr', 8), ('fcg', 'v_1595', 2, 'led_cgst', 'Cr', 49104), ('fsg', 'v_1595', 3, 'led_sgst', 'Cr', 49104)`).run();
    for (let i = 0; i < 13; i++) {
      const amt = i < 12 ? 40000 : 65600; // 12*40000 + 65600 = 545600
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise) VALUES (?, 'v_1595', ?, 'led_sales_18', 'Cr', ?)`)
        .run(`fs_${i}`, 10 + i, amt);
    }

    const stmt = generateFullLedgerStatement(db, {
      ledgerId: 'led_sales_18',
      fromDate: '2025-04-01',
      toDate: '2026-03-31'
    });

    expect(stmt.rows).toHaveLength(2);
    expect(stmt.rows[0]).toMatchObject({ id: 'v_1594', creditPaise: 437600, particulars: 'Cash' });
    expect(stmt.rows[1]).toMatchObject({ id: 'v_1595', creditPaise: 545600, particulars: 'Cash' });
    expect(stmt.totalCrPaise).toBe(983200);
    expect(stmt.closingPaise).toBe(-983200);
  });

  it('supports Alt+R temporary hide line and Alt+U restore in LedgerStatementView', async () => {
    (window as any).lekhaDb = {
      reports: {
        ledgerStatement: vi.fn().mockResolvedValue({ success: true, data: mockStatementResult })
      }
    };

    render(
      <ReportConfigProvider companyKey="c1">
        <LedgerStatementView />
      </ReportConfigProvider>
    );

    await waitFor(() => expect(screen.getByText(/Total \(2\)/i)).toBeTruthy());

    // Press Alt+R -> removes selected line (1594), updates Total to (1) & 5,456.00
    fireEvent.keyDown(window, { key: 'r', altKey: true });
    expect(screen.getByText(/Total \(1\)/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Restore \(1\) Alt\+U/i })).toBeTruthy();

    // Press Alt+U -> restores both lines
    fireEvent.keyDown(window, { key: 'u', altKey: true });
    expect(screen.getByText(/Total \(2\)/i)).toBeTruthy();
  });

  it('removes magic 100vh max-h caps across all 5 report views and keeps shortcut registry conflict-free', () => {
    expect(detectShortcutConflicts()).toEqual([]);

    const reportFiles = [
      'src/components/reports/LedgerStatementTable.tsx',
      'src/components/reports/DayBookView.tsx',
      'src/components/reports/BillsOutstandingView.tsx',
      'src/components/reports/TrialBalanceTable.tsx',
      'src/components/reports/StockSummaryTable.tsx'
    ];
    for (const rel of reportFiles) {
      const content = fs.readFileSync(path.resolve(rel), 'utf8');
      expect(content).not.toMatch(/max-h-\[calc\(100vh-/);
      expect(content).toContain('flex-1 min-h-0');
    }
  });
});
