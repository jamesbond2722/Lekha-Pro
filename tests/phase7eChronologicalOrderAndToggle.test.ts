import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import Database from 'better-sqlite3';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';
import { generateDayBookReport } from '../electron/engine/reports/dayBookReport';
import { buildDayBookExportData } from '../src/shared/registerExportBuilders';

describe('Phase 7E: Option A Chronological Ascending Default (1st -> 31st) & Oldest/Newest Toggle', () => {
  it('defaults both Day Book and Ledger Statement F12 configs to date_asc (1st -> 31st)', () => {
    expect(DEFAULT_REPORT_F12_CONFIG.daybook.sortOrder).toBe('date_asc');
    expect(DEFAULT_REPORT_F12_CONFIG.ledgerStatement.sortOrder).toBe('date_asc');
  });

  it('returns Day Book SQL rows in ascending chronological order by default, and supports date_desc toggle', () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE ledgers (id TEXT PRIMARY KEY, name TEXT);
      CREATE TABLE vouchers (
        id TEXT PRIMARY KEY, voucher_number TEXT, voucher_type TEXT, date TEXT,
        party_ledger_id TEXT, narration TEXT, is_cancelled INTEGER DEFAULT 0
      );
      CREATE TABLE voucher_entries (
        id TEXT PRIMARY KEY, voucher_id TEXT, ledger_id TEXT, type TEXT, amount_paise INTEGER, entry_index INTEGER
      );
      INSERT INTO ledgers VALUES ('l1', 'Cash-in-Hand'), ('l2', 'Sales A/c');
      INSERT INTO vouchers VALUES ('v_mar', 'INV-099', 'Sales', '2027-03-31', 'l1', 'Year end', 0);
      INSERT INTO vouchers VALUES ('v_apr', 'INV-001', 'Sales', '2026-04-01', 'l1', 'Opening day', 0);
      INSERT INTO voucher_entries VALUES ('e1', 'v_mar', 'l1', 'Dr', 10000, 0), ('e2', 'v_mar', 'l2', 'Cr', 10000, 1);
      INSERT INTO voucher_entries VALUES ('e3', 'v_apr', 'l1', 'Dr', 5000, 0), ('e4', 'v_apr', 'l2', 'Cr', 5000, 1);
    `);

    const ascRep = generateDayBookReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(ascRep.items.map((x) => x.date)).toEqual(['2026-04-01', '2027-03-31']);

    const descRep = generateDayBookReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31', sortOrder: 'date_desc' });
    expect(descRep.items.map((x) => x.date)).toEqual(['2027-03-31', '2026-04-01']);
    db.close();
  });

  it('exports Day Book chronologically (1st -> 31st) by default and honors date_desc when toggled', () => {
    const sample: any[] = [
      { id: 'v2', date: '2027-03-31', voucherType: 'Journal', voucherNumber: 'JV-99', totalAmountPaise: 20000, entries: [] },
      { id: 'v1', date: '2026-04-01', voucherType: 'Journal', voucherNumber: 'JV-01', totalAmountPaise: 10000, entries: [] },
    ];
    const asc = buildDayBookExportData({
      filtered: sample,
      cfg: { isDetailed: false, showNarration: false, showCancelled: false, sortOrder: 'date_asc' },
    });
    expect(asc.rows[0][0]).toBe('2026-04-01');
    expect(asc.rows[1][0]).toBe('2027-03-31');

    const desc = buildDayBookExportData({
      filtered: sample,
      cfg: { isDetailed: false, showNarration: false, showCancelled: false, sortOrder: 'date_desc' },
    });
    expect(desc.rows[0][0]).toBe('2027-03-31');
    expect(desc.rows[1][0]).toBe('2026-04-01');
  });

  it('exposes the one-click Oldest / Newest toggle in ReportToolbar, DayBookView, and LedgerStatementView', () => {
    for (const rel of [
      'src/components/reports/ReportToolbar.tsx',
      'src/components/reports/DayBookView.tsx',
      'src/components/reports/LedgerStatementView.tsx',
    ]) {
      const code = fs.readFileSync(path.resolve(rel), 'utf8');
      expect(code).toContain('Oldest');
      expect(code).toContain('Newest');
    }
  });
});
