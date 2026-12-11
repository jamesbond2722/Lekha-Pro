// @vitest-environment jsdom
import React, { useState } from 'react';
import Database from 'better-sqlite3';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import {
  generateBalanceSheetReport,
  generateIcaiBalanceSheetReport,
  generateIcaiProfitAndLossReport,
  generateProfitAndLossReport,
  generateStockSummaryReport
} from '../electron/engine/reports';
import { IcaiVerticalBalanceSheet } from '../src/components/reports/IcaiVerticalBalanceSheet';
import { IcaiVerticalProfitAndLoss } from '../src/components/reports/IcaiVerticalProfitAndLoss';
import { TFormatBalanceSheet } from '../src/components/reports/TFormatBalanceSheet';
import { TFormatProfitAndLoss } from '../src/components/reports/TFormatProfitAndLoss';
import { StockSummaryView } from '../src/components/reports/StockSummaryView';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';

const mockOpenTab = vi.fn();
const mockStockGroups = [
  { id: 'sg_elec', name: 'Electronics', parentGroupId: null },
  { id: 'sg_phone', name: 'Smartphones', parentGroupId: 'sg_elec' }
];

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Tree Report Co', financialYearStart: '2026-04-01' },
    vouchers: [],
    godowns: [],
    stockGroups: mockStockGroups,
    currentDate: '2026-06-30',
    periodFrom: '2026-04-01',
    periodTo: '2026-06-30',
    setIsPeriodModalOpen: vi.fn(),
    setActiveView: vi.fn(),
    openTab: mockOpenTab,
    openMasterModal: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

function setupSqlFixture() {
  const db = new Database(':memory:') as unknown as SqliteDatabase;
  runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
  db.prepare(`
    INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
    VALUES ('current', 'Tree Report Co', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
  `).run();
  db.prepare(`
    INSERT INTO entity_profile (id, entity_type, business_type, icai_level, gst_scheme, statement_format, partner_interest_placement, created_at, updated_at)
    VALUES ('current', 'PROPRIETORSHIP', 'TRADING', 'LEVEL_IV', 'REGULAR', 'ICAI_NCE', 'APPROPRIATION', datetime('now'), datetime('now'))
  `).run();
  db.prepare(`
    INSERT OR IGNORE INTO fs_formats (format_code, name, version, created_at)
    VALUES ('ICAI_NCE', 'ICAI Non-Corporate Entities', '1.0', datetime('now'))
  `).run();
  db.prepare(`
    INSERT INTO fs_lines (id, format_code, line_code, label, parent_line_code, section, sort_order, formula)
    VALUES
      ('f1', 'ICAI_NCE', 'BS.L.OF', 'I Owners Funds', NULL, 'BS_LIABILITY', 1, 'BS.L.OF.CAP + BS.L.OF.RES'),
      ('f2', 'ICAI_NCE', 'BS.L.OF.CAP', '(a) Capital', 'BS.L.OF', 'BS_LIABILITY', 2, NULL),
      ('f3', 'ICAI_NCE', 'BS.L.OF.RES', '(b) Reserves', 'BS.L.OF', 'BS_LIABILITY', 3, NULL),
      ('f4', 'ICAI_NCE', 'BS.L.TOT', 'TOTAL LIABILITIES', NULL, 'BS_LIABILITY', 9, 'BS.L.OF'),
      ('f5', 'ICAI_NCE', 'BS.A.C', 'II Current assets', NULL, 'BS_ASSET', 10, 'BS.A.C.TR + BS.A.C.CASH + BS.A.C.STK'),
      ('f6', 'ICAI_NCE', 'BS.A.C.TR', '(c) Trade receivables', 'BS.A.C', 'BS_ASSET', 11, NULL),
      ('f7', 'ICAI_NCE', 'BS.A.C.CASH', '(d) Cash and bank', 'BS.A.C', 'BS_ASSET', 12, NULL),
      ('f8', 'ICAI_NCE', 'BS.A.C.STK', '(b) Inventories', 'BS.A.C', 'BS_ASSET', 13, NULL),
      ('f9', 'ICAI_NCE', 'BS.A.TOT', 'TOTAL ASSETS', NULL, 'BS_ASSET', 19, 'BS.A.C'),
      ('f10', 'ICAI_NCE', 'PL.I.REV', 'I Revenue', NULL, 'PL_INCOME', 20, NULL),
      ('f11', 'ICAI_NCE', 'PL.II.OI', 'II Other income', NULL, 'PL_INCOME', 21, NULL),
      ('f12', 'ICAI_NCE', 'PL.III.TOT', 'III Total income', NULL, 'PL_INCOME', 22, 'PL.I.REV + PL.II.OI'),
      ('f13', 'ICAI_NCE', 'PL.IV', 'IV Expenses', NULL, 'PL_EXPENSE', 23, 'PL.IV.COGS + PL.IV.OTH'),
      ('f14', 'ICAI_NCE', 'PL.IV.COGS', '(a) Cost of materials', 'PL.IV', 'PL_EXPENSE', 24, NULL),
      ('f15', 'ICAI_NCE', 'PL.IV.OTH', '(e) Other expenses', 'PL.IV', 'PL_EXPENSE', 25, NULL),
      ('f16', 'ICAI_NCE', 'PL.IV.TOT', 'Total Expenses', NULL, 'PL_EXPENSE', 26, 'PL.IV.COGS + PL.IV.OTH'),
      ('f17', 'ICAI_NCE', 'PL.XV', 'XV Profit for period', NULL, 'PL_APPROPRIATION', 27, 'PL.III.TOT - PL.IV.TOT')
  `).run();

  db.prepare(`
    INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, fs_line_code)
    VALUES
      ('g_cap', 'Capital Account', NULL, 'Liability', 0, 'BS.L.OF.CAP'),
      ('g_ca', 'Current Assets', NULL, 'Asset', 0, 'BS.A.C'),
      ('g_sd', 'Sundry Debtors', 'g_ca', 'Asset', 0, 'BS.A.C.TR'),
      ('g_sz', 'South Zone Debtors', 'g_sd', 'Asset', 0, 'BS.A.C.TR'),
      ('g_cash', 'Cash-in-Hand', 'g_ca', 'Asset', 0, 'BS.A.C.CASH'),
      ('g_sal', 'Sales Accounts', NULL, 'Income', 1, 'PL.I.REV'),
      ('g_pur', 'Purchase Accounts', NULL, 'Expense', 1, 'PL.IV.COGS'),
      ('g_ie', 'Indirect Expenses', NULL, 'Expense', 0, 'PL.IV.OTH'),
      ('g_adm', 'Admin Expenses', 'g_ie', 'Expense', 0, 'PL.IV.OTH')
  `).run();

  db.prepare(`
    INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
    VALUES
      ('l_cap', 'Owner Capital', 'g_cap', 40000, 'Cr'),
      ('l_cash', 'Main Cash', 'g_cash', 40000, 'Dr'),
      ('l_sz_party', 'Chennai Mart', 'g_sz', 0, 'Dr'),
      ('l_sal', 'Product Sales', 'g_sal', 0, 'Cr'),
      ('l_pur', 'Mobile Purchases', 'g_pur', 0, 'Dr'),
      ('l_legal', 'Legal Fees', 'g_adm', 0, 'Dr')
  `).run();

  db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_pcs', 'Pieces', 'PCS', 0)`).run();
  db.prepare(`INSERT INTO stock_groups (id, name, parent_group_id) VALUES ('sg_elec', 'Electronics', NULL), ('sg_phone', 'Smartphones', 'sg_elec')`).run();
  db.prepare(`
    INSERT INTO stock_items (id, name, stock_group_id, unit_id, hsn_code, gst_rate_percent, opening_qty_milli, opening_rate_paise, opening_value_paise, standard_purchase_rate_paise)
    VALUES ('itm_px', 'Pixel Phone', 'sg_phone', 'u_pcs', '8517', 18, 0, 10000, 0, 10000)
  `).run();

  postVoucher(db, {
    voucherType: 'Purchase',
    voucherNumber: 'PUR-1',
    date: '2026-04-20',
    narration: 'Opening stock purchase',
    entries: [
      { ledgerId: 'l_pur', type: 'Dr', amountPaise: 20000 },
      { ledgerId: 'l_cash', type: 'Cr', amountPaise: 20000 }
    ],
    stockMovements: [
      {
        itemId: 'itm_px',
        movementType: 'IN',
        qtyMilli: 2000,
        ratePaise: 10000,
        amountPaise: 20000,
        discountPercent: 0,
        gstRatePercent: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalPaise: 20000
      }
    ]
  });
  postVoucher(db, {
    voucherType: 'Sales',
    voucherNumber: 'S-1',
    date: '2026-05-01',
    narration: 'Sale to South party',
    entries: [
      { ledgerId: 'l_sz_party', type: 'Dr', amountPaise: 60000 },
      { ledgerId: 'l_sal', type: 'Cr', amountPaise: 60000 }
    ]
  });
  postVoucher(db, {
    voucherType: 'Payment',
    voucherNumber: 'P-1',
    date: '2026-05-02',
    narration: 'Legal bill',
    entries: [
      { ledgerId: 'l_legal', type: 'Dr', amountPaise: 15000 },
      { ledgerId: 'l_cash', type: 'Cr', amountPaise: 15000 }
    ]
  });
  return db;
}

describe('Phase 3: Expandable Headings & Multi-Level Sub-Point Drilldown', () => {
  it('enriches BS, P&L, ICAI statements and Stock Summary with group hierarchy metadata without breaking balance', () => {
    const db = setupSqlFixture();
    try {
      const bs = generateBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(bs.isBalanced).toBe(true);
      expect(bs.assets.items?.sundryDebtors?.[0]).toMatchObject({ name: 'Chennai Mart', groupId: 'g_sz', groupName: 'South Zone Debtors' });
      expect(bs.groups?.some((g) => g.id === 'g_sz' && g.parentGroupId === 'g_sd')).toBe(true);

      const icaiBs = generateIcaiBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(icaiBs.isBalanced).toBe(true);
      const trLine = icaiBs.lines.find((l) => l.lineCode === 'BS.A.C.TR');
      expect(trLine?.ledgers?.[0]).toMatchObject({ name: 'Chennai Mart', groupId: 'g_sz' });

      const pnl = generateProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(pnl.indirectExpenseItems[0]).toMatchObject({ name: 'Legal Fees', groupId: 'g_adm', groupName: 'Admin Expenses' });

      const icaiPnl = generateIcaiProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(icaiPnl.groups?.length).toBeGreaterThanOrEqual(8);

      const stock = generateStockSummaryReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(stock[0]).toMatchObject({ name: 'Pixel Phone', stockGroupId: 'sg_phone', stockGroupName: 'Smartphones' });
    } finally {
      db.close();
    }
  });

  it('expands ICAI Balance Sheet and ICAI P&L section headings -> sub-lines -> sub-groups -> ledgers -> drills down', () => {
    const db = setupSqlFixture();
    const icaiBs = generateIcaiBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
    const icaiPnl = generateIcaiProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
    db.close();

    const drillSpy = vi.fn();
    const BsTreeHarness = () => {
      const [exp, setExp] = useState<Set<string>>(new Set());
      const toggle = (k: string) => setExp((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });
      return <IcaiVerticalBalanceSheet lines={icaiBs.lines} groups={icaiBs.groups} expandedLines={exp} toggleExpand={toggle} onDrillDown={drillSpy} />;
    };

    render(<BsTreeHarness />);
    expect(screen.queryByText('(c) Trade receivables')).toBeNull();
    fireEvent.click(screen.getByText('II Current assets'));
    expect(screen.getByText('(c) Trade receivables')).toBeTruthy();
    expect(screen.queryByText('South Zone Debtors')).toBeNull();

    fireEvent.click(screen.getByText('(c) Trade receivables'));
    expect(screen.getByText('Sundry Debtors')).toBeTruthy();
    expect(screen.queryByText('South Zone Debtors')).toBeNull();

    fireEvent.click(screen.getByText('Sundry Debtors'));
    expect(screen.getByText('South Zone Debtors')).toBeTruthy();
    expect(screen.queryByText(/Chennai Mart/)).toBeNull();

    fireEvent.click(screen.getByText('South Zone Debtors'));
    fireEvent.click(screen.getByText(/Chennai Mart/));
    expect(drillSpy).toHaveBeenCalledWith('Chennai Mart');

    cleanup();
    const drillPnl = vi.fn();
    render(<IcaiVerticalProfitAndLoss lines={icaiPnl.lines} groups={icaiPnl.groups} onDrillDown={drillPnl} />);
    expect(screen.queryByText('(e) Other expenses')).toBeNull();
    fireEvent.click(screen.getByText('IV Expenses'));
    fireEvent.click(screen.getByText('(e) Other expenses'));
    fireEvent.click(screen.getByText('Indirect Expenses'));
    fireEvent.click(screen.getByText('Admin Expenses'));
    fireEvent.click(screen.getByText(/Legal Fees/));
    expect(drillPnl).toHaveBeenCalledWith(expect.objectContaining({ lineCode: 'PL.IV.OTH' }), 'Legal Fees');
  });

  it('expands T-Format Balance Sheet, T-Format P&L, and Group-wise Stock Summary step-by-step', async () => {
    const db = setupSqlFixture();
    const bs = generateBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
    const pnl = generateProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
    const stockRows = generateStockSummaryReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
    db.close();

    const drillBs = vi.fn();
    render(<TFormatBalanceSheet bs={bs as any} onDrillLedger={drillBs} />);
    expect(screen.queryByText(/Chennai Mart/)).toBeNull();
    fireEvent.click(screen.getByText('Sundry Debtors (Receivables)'));
    expect(screen.getByText('South Zone Debtors')).toBeTruthy();
    fireEvent.click(screen.getByText('South Zone Debtors'));
    fireEvent.click(screen.getByText(/Chennai Mart/));
    expect(drillBs).toHaveBeenCalledWith('Chennai Mart');

    cleanup();
    const drillPnl = vi.fn();
    render(<TFormatProfitAndLoss pnl={pnl as any} netProfit={pnl.netProfitPaise} cfg={DEFAULT_REPORT_F12_CONFIG.pnl} onDrillLedger={drillPnl} />);
    expect(screen.queryByText(/Legal Fees/)).toBeNull();
    fireEvent.click(screen.getByText('Indirect Expenses'));
    expect(screen.getByText('Admin Expenses')).toBeTruthy();
    fireEvent.click(screen.getByText('Admin Expenses'));
    fireEvent.click(screen.getByText(/Legal Fees/));
    expect(drillPnl).toHaveBeenCalledWith('Legal Fees');

    cleanup();
    (window as any).lekhaDb = { reports: { stockSummary: vi.fn().mockResolvedValue({ success: true, data: stockRows }) } };
    render(<StockSummaryView />);
    const tbl = await waitFor(() => {
      const t = screen.getByRole('table');
      expect(within(t).getByText('Electronics')).toBeTruthy();
      return t;
    });
    expect(within(tbl).queryByText('Pixel Phone')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(within(tbl).getByText('Smartphones')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(within(tbl).getByText('Pixel Phone')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(await screen.findByText(/Item Stock Vouchers/i)).toBeTruthy();
  });
});
