// @vitest-environment jsdom
import React, { useState } from 'react';
import Database from 'better-sqlite3';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { KeyboardList } from '../src/components/common/KeyboardList';
import { DayBookView } from '../src/components/reports/DayBookView';
import { generateDayBookReport } from '../electron/engine/reports/dayBookReport';
import { generateFullLedgerStatement } from '../electron/engine/reports/ledgerStatementEngine';
import { getVouchersPaginatedQuery } from '../electron/db/queries/voucherQueries';
import { runMigrations } from '../electron/db/migrationRunner';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { postVoucher } from '../electron/engine/postVoucher';
import * as tallyXmlSvc from '../src/services/tallyXml';

const largeVouchers = Array.from({ length: 600 }, (_, i) => ({
  id: `v_${i}`,
  companyId: 'c1',
  voucherNumber: `S-${i + 1}`,
  voucherType: 'Sales',
  date: '2026-04-05',
  partyLedgerId: 'l_debtor',
  partyName: `Buyer ${i + 1}`,
  narration: `Invoice ${i + 1}`,
  totalAmountPaise: 10000,
  isCancelled: false,
  entries: [
    { ledgerId: 'l_debtor', ledgerName: `Buyer ${i + 1}`, type: 'Dr', amountPaise: 10000 },
    { ledgerId: 'l_sales', ledgerName: 'Sales A/c', type: 'Cr', amountPaise: 10000 }
  ]
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    vouchers: largeVouchers,
    activeCompany: { id: 'c1', name: 'Big Store', financialYearStart: '2026-04-01' },
    setActiveView: vi.fn(),
    openVoucherModal: vi.fn(),
    deleteVoucher: vi.fn(),
    setPrintVoucher: vi.fn(),
    setPrintMode: vi.fn(),
    periodFrom: '2026-04-01',
    periodTo: '2026-04-30',
    setIsPeriodModalOpen: vi.fn(),
    currentDate: '2026-04-15',
    activeTab: { id: 'daybook' }
  })
}));

vi.mock('../src/context/ReportConfigContext', () => ({
  useReportConfig: () => ({
    config: {
      daybook: { isDetailed: false, showNarration: false, showCancelled: true, sortOrder: 'date_desc' }
    },
    openF12: vi.fn(),
    updateSection: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('No-Freeze Windowed Lists & Batched SQLite Queries', () => {
  it('windows 2,500 KeyboardList rows to ~100 DOM nodes and supports End/Home/Enter with exact global index', () => {
    const items = Array.from({ length: 2500 }, (_, i) => ({ id: `r_${i}`, name: `Row #${i + 1}` }));
    const onEnter = vi.fn();

    const Harness = () => {
      const [idx, setIdx] = useState(0);
      return (
        <table>
          <KeyboardList
            as="tbody"
            items={items}
            selectedIndex={idx}
            onSelectIndex={setIdx}
            onEnter={onEnter}
            getKey={(r) => r.id}
            getText={(r) => r.name}
            renderItem={(r) => (
              <tr>
                <td>{r.name}</td>
              </tr>
            )}
          />
        </table>
      );
    };

    const { container } = render(<Harness />);
    expect(container.querySelectorAll('tr[data-list-index]').length).toBeLessThanOrEqual(110);
    expect(screen.getByText('Row #1')).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'End' });
    expect(screen.getByText('Row #2500')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledWith(items[2499], 2499);

    fireEvent.keyDown(document.body, { key: 'Home' });
    expect(screen.getByText('Row #1')).toBeTruthy();
  });

  it('keeps DayBook totals and CSV export complete across all 600 vouchers while windowing visible DOM rows', () => {
    const csvSpy = vi.spyOn(tallyXmlSvc, 'exportToCsv').mockImplementation(() => {});

    const { container } = render(<DayBookView />);
    expect(screen.getByText('Showing 600 vouchers')).toBeTruthy();
    expect(screen.getByText(/Total Value: ₹60,000\.00/i)).toBeTruthy();
    expect(container.querySelectorAll('tbody tr[data-list-index]').length).toBeLessThanOrEqual(110);

    fireEvent.click(screen.getByTitle(/Export CSV/i));
    expect(csvSpy).toHaveBeenCalledTimes(1);
    const exportedRows = csvSpy.mock.calls[0][2];
    expect(exportedRows).toHaveLength(601); // 600 filtered vouchers + 1 TOTAL row
    expect(exportedRows[600][3]).toBe('TOTAL (600 vouchers)');
  });

  it('batch-loads >400 SQLite vouchers cleanly in generateDayBookReport, getVouchersPaginatedQuery & ledgerStatementEngine', () => {
    const tmpFile = path.join(fs.mkdtempSync(path.join(process.cwd(), '.tmp_perf_')), 'perf.lekha');
    try {
      const migrationsDir = path.resolve(process.cwd(), 'electron/migrations');
      const templatesDir = path.resolve(process.cwd(), 'electron/templates');
      seedCompanyDatabase({
        filePath: tmpFile,
        companyName: 'Perf Test Co',
        state: 'Karnataka',
        stateCode: '29',
        financialYearStart: '2026-04-01',
        financialYearEnd: '2027-03-31',
        booksBeginningFrom: '2026-04-01',
        entityType: 'PROPRIETORSHIP',
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'UNREGISTERED',
        templatesDir,
        migrationsDir
      });

      const db = new Database(tmpFile);
      runMigrations(db as any, tmpFile, migrationsDir);
      const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash' LIMIT 1").get() as { id: string };
      const sales = db.prepare("SELECT id FROM ledgers WHERE name LIKE 'Sales%' LIMIT 1").get() as { id: string };

      const tx = db.transaction(() => {
        for (let i = 0; i < 450; i++) {
          postVoucher(db as any, {
            voucherNumber: `P-${i + 1}`,
            voucherType: 'Sales',
            date: '2026-04-10',
            entries: [
              { ledgerId: cash.id, type: 'Dr', amountPaise: 5000 },
              { ledgerId: sales.id, type: 'Cr', amountPaise: 5000 }
            ]
          });
        }
      });
      tx();

      const dayBook = generateDayBookReport(db as any, { fromDate: '2026-04-01', toDate: '2026-04-30' });
      expect(dayBook.count).toBe(450);
      expect(dayBook.totalDebitPaise).toBe(450 * 5000);
      expect(dayBook.items[0].entries).toHaveLength(2);

      const page1 = getVouchersPaginatedQuery(db as any, { limit: 100, offset: 0 });
      expect(page1.totalCount).toBe(450);
      expect(page1.items).toHaveLength(100);
      expect(page1.items[0].entries).toHaveLength(2);

      const ledgerStmt = generateFullLedgerStatement(db as any, { ledgerId: cash.id, fromDate: '2026-04-01', toDate: '2026-04-30' });
      expect(ledgerStmt.rows).toHaveLength(450);
      expect(ledgerStmt.totalDrPaise).toBe(450 * 5000);
      db.close();
    } finally {
      fs.rmSync(path.dirname(tmpFile), { recursive: true, force: true });
    }
  });
});
