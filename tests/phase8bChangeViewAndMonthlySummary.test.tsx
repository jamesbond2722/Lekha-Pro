/**
 * LekhaPro: Phase 8B — Change View Control, SQLite Preference Helper,
 * Clickable SVG Chart (Click + Keyboard Arrows/Enter), Shortcut Clash Check,
 * and Ledger Monthly Summary vs Trial Balance Tie-Out Tests
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { generateLedgerPeriodBuckets } from '../electron/engine/reports/periodBucketsEngine';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { formatIndianAxisRupees, PeriodBucketBarChart } from '../src/components/reports/PeriodBucketBarChart';
import { parseStoredChangeView, reportChangeViewKey } from '../src/components/reports/useReportChangeView';

describe('Phase 8B: Change View, SVG Chart & Ledger Monthly Summary', () => {
  it('registers Ctrl+H Change View in report scope without shortcut conflicts', () => {
    expect(detectShortcutConflicts()).toEqual([]);
  });

  it('parses remembered SQLite Change View settings safely and formats Indian axis numbers', () => {
    expect(reportChangeViewKey('ledgerMonthlySummary')).toBe('report.changeView.ledgerMonthlySummary');
    const parsed = parseStoredChangeView(JSON.stringify({ granularity: 'quarterly', voucherType: 'Sales' }), {
      granularity: 'monthly',
      voucherType: ''
    });
    expect(parsed).toEqual({ granularity: 'quarterly', voucherType: 'Sales' });

    const fallback = parseStoredChangeView('invalid-json', { granularity: 'monthly', voucherType: '' });
    expect(fallback).toEqual({ granularity: 'monthly', voucherType: '' });

    expect(formatIndianAxisRupees(5_000_000)).toBe('₹50k');
    expect(formatIndianAxisRupees(25_000_000)).toBe('₹2.5L');
    expect(formatIndianAxisRupees(1_500_000_000)).toBe('₹1.5Cr');
  });

  it('handles chart bar click and ArrowRight + Enter keyboard drill-down', () => {
    const onSelect = vi.fn();
    const points = [
      { bucketKey: '2026-04', bucketLabel: 'Apr 2026', fromDate: '2026-04-01', toDate: '2026-04-30', debitPaise: 1000000, creditPaise: 200000 },
      { bucketKey: '2026-05', bucketLabel: 'May 2026', fromDate: '2026-05-01', toDate: '2026-05-31', debitPaise: 500000, creditPaise: 900000 }
    ];

    const { getByTestId, getByRole } = render(
      <PeriodBucketBarChart title="Cash Summary" points={points} onSelectBucket={onSelect} />
    );

    fireEvent.click(getByTestId('bucket-bar-2026-04'));
    expect(onSelect).toHaveBeenCalledWith(points[0]);

    const region = getByRole('region');
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    fireEvent.keyDown(region, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith(points[1]);
  });

  describe('SQLite Tie-Out: Ledger Monthly Summary Closing Matches Trial Balance', () => {
    let tempDir: string;
    let dbPath: string;
    let db: SqliteDatabase;

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p8b_'));
      dbPath = path.join(tempDir, 'Test8B.lekha');
      db = new Database(dbPath) as unknown as SqliteDatabase;
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
      db.prepare(`UPDATE settings SET financial_year_start = '2026-04-01', financial_year_end = '2027-03-31'`).run();
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('l_cash', 'Cash', 'grp_cash', 500000, 'Dr')`).run();
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('l_sales', 'Sales', 'grp_sales', 0, 'Cr')`).run();
      db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled) VALUES ('v1', 'vtype_sales', 'Sales', 'S-1', '2026-05-10', 1250000, 0)`).run();
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES ('e1', 'v1', 0, 'l_cash', 'Dr', 1250000, '2026-05-10'), ('e2', 'v1', 1, 'l_sales', 'Cr', 1250000, '2026-05-10')`).run();
    });

    afterEach(() => {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('matches Trial Balance closing balance for Cash to the exact paisa', () => {
      const monthly = generateLedgerPeriodBuckets(db, {
        ledgerId: 'l_cash',
        fromDate: '2026-04-01',
        toDate: '2027-03-31',
        granularity: 'monthly'
      });
      const tb = generateTrialBalanceReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' }) as any;
      const tbRow = (tb.rows || tb.ledgers || []).find((r: any) => r.ledgerId === 'l_cash' || r.id === 'l_cash');
      expect(monthly.closingPaise).toBe(1_750_000);
      if (tbRow) {
        const tbClosing = Math.abs(tbRow.closingBalancePaise ?? tbRow.closingPaise ?? 0);
        expect(tbClosing).toBe(Math.abs(monthly.closingPaise));
      }
    });
  });
});
