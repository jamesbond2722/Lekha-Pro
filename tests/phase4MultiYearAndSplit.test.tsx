// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { postVoucher } from '../electron/engine/postVoucher';
import { syncFinancialYearsFromBooks } from '../electron/engine/fyHelper';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { executeYearEndClosing } from '../electron/engine/yearEndClosing';
import { splitCompanyDatabase } from '../electron/engine/splitCompanyEngine';
import { isViewEnabled } from '../src/config/releaseScope';
import { PeriodModal } from '../src/components/modals/PeriodModal';
import * as fyService from '../src/services/financialYearService';

const testDir = path.resolve(__dirname, '../temp_test_phase4');

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    isPeriodModalOpen: true,
    setIsPeriodModalOpen: vi.fn(),
    periodFrom: '2024-04-01',
    periodTo: '2025-03-31',
    setPeriod: vi.fn(),
    currentDate: '2024-06-15',
    activeCompany: { id: 'c1', name: 'MultiYear Co', financialYearStart: '2024-04-01' }
  })
}));

function buildMultiYearCompany(filePath: string) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  seedCompanyDatabase({
    filePath,
    companyName: 'Shohib Traders',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2022-04-01',
    financialYearEnd: '2023-03-31',
    booksBeginningFrom: '2022-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'UNREGISTERED',
    proprietorName: 'Shohib',
    templatesDir: path.resolve(__dirname, '../electron/templates'),
    migrationsDir: path.resolve(__dirname, '../electron/migrations')
  } as any);

  const db = new Database(filePath);
  db.pragma('foreign_keys = ON');
  try {
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, standard_purchase_rate_paise, opening_value_paise, gst_rate_percent, is_active)
      VALUES ('item_steel', 'Steel Rod', 'unit_pcs', '7214', 0, 10000, 10000, 0, 0, 1)
    `).run();

    const findLedger = (groupLike: string) =>
      (db.prepare(
        `SELECT l.id FROM ledgers l JOIN account_groups g ON l.group_id = g.id WHERE LOWER(g.name) LIKE ? LIMIT 1`
      ).get(groupLike) as any).id;

    const bank = findLedger('%bank%');
    const cash = findLedger('%cash%');
    const sales = findLedger('%sales%');
    const purchase = findLedger('%purchase%');
    const capital = findLedger('%capital%');

    // Capital introduced in FY 22-23: Rs 10,000
    postVoucher(db as any, {
      voucherTypeId: 'vt_receipt',
      voucherType: 'Receipt',
      date: '2022-04-10',
      entries: [
        { ledgerId: bank, type: 'Dr', amountPaise: 1000000 },
        { ledgerId: capital, type: 'Cr', amountPaise: 1000000 }
      ]
    });

    // Purchase 10 pcs @ Rs 100 = Rs 1,000 in FY 22-23
    postVoucher(db as any, {
      voucherTypeId: 'vt_purchase',
      voucherType: 'Purchase',
      date: '2022-06-15',
      entries: [
        { ledgerId: purchase, type: 'Dr', amountPaise: 100000 },
        { ledgerId: bank, type: 'Cr', amountPaise: 100000 }
      ],
      stockMovements: [
        { itemId: 'item_steel', godownId: 'godown_main', movementType: 'IN', qtyMilli: 10000, ratePaise: 10000, amountPaise: 100000 }
      ]
    });

    // Sell 4 pcs @ Rs 200 = Rs 800 in FY 23-24
    postVoucher(db as any, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2023-08-20',
      entries: [
        { ledgerId: cash, type: 'Dr', amountPaise: 80000 },
        { ledgerId: sales, type: 'Cr', amountPaise: 80000 }
      ],
      stockMovements: [
        { itemId: 'item_steel', godownId: 'godown_main', movementType: 'OUT', qtyMilli: 4000, ratePaise: 20000, amountPaise: 80000 }
      ]
    });

    // Sell 2 more pcs @ Rs 250 = Rs 500 in FY 24-25
    postVoucher(db as any, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-07-05',
      entries: [
        { ledgerId: bank, type: 'Dr', amountPaise: 50000 },
        { ledgerId: sales, type: 'Cr', amountPaise: 50000 }
      ],
      stockMovements: [
        { itemId: 'item_steel', godownId: 'godown_main', movementType: 'OUT', qtyMilli: 2000, ratePaise: 25000, amountPaise: 50000 }
      ]
    });
  } finally {
    db.close();
  }
}

describe('Phase 4: Multi-year Running Books, Stock Period Carry-Forward, and Split Books', () => {
  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('tracks multi-year stock openings, syncs FYs, and carries real closing stock on year-end closing', () => {
    const filePath = path.join(testDir, 'running_co.lekha');
    buildMultiYearCompany(filePath);

    const db = new Database(filePath);
    try {
      syncFinancialYearsFromBooks(db as any);
      const fys = db.prepare('SELECT id, label FROM financial_years ORDER BY start_date ASC').all() as any[];
      expect(fys.map((f) => f.id)).toEqual(['fy_2022_23', 'fy_2023_24', 'fy_2024_25']);

      // FY 23-24 Stock Summary starts with FY 22-23 closing stock (10 pcs) and closes with 6 pcs
      const stock2324 = generateStockSummaryReport(db as any, { fromDate: '2023-04-01', toDate: '2024-03-31' });
      const steel2324 = stock2324.find((s) => s.id === 'item_steel')!;
      expect(steel2324.openingQtyMilli).toBe(10000);
      expect(steel2324.outwardQtyMilli).toBe(4000);
      expect(steel2324.closingQtyMilli).toBe(6000);

      // P&L FY 23-24 reflects Opening Stock Rs 1,000 + Sales Rs 800 + Closing Stock Rs 600 = Net Profit Rs 400
      const pnl2324 = generateProfitAndLossReport(db as any, { fromDate: '2023-04-01', toDate: '2024-03-31' });
      expect(pnl2324.openingStockPaise).toBe(100000);
      expect(pnl2324.closingStockPaise).toBe(60000);
      expect(pnl2324.salesTotalPaise).toBe(80000);
      expect(pnl2324.netProfitPaise).toBe(40000);

      // Closing FY 22-23 stores real closing stock (10 pcs) instead of 0 initial opening
      executeYearEndClosing(db as any, {
        currentFyId: 'fy_2022_23',
        nextFyId: 'fy_2023_24_closed_test',
        nextFyLabel: 'FY 2023-24 Test',
        nextFyStartDate: '2023-04-01',
        nextFyEndDate: '2024-03-31'
      });
      const stockRollover = db
        .prepare(`SELECT qty_milli FROM stock_fy_opening WHERE fy_id = 'fy_2023_24_closed_test' AND item_id = 'item_steel'`)
        .get() as any;
      expect(stockRollover.qty_milli).toBe(10000);
    } finally {
      db.close();
    }
  });

  it('splits a continual multi-year company at 2024-04-01 into archive and fresh balanced active books', () => {
    const filePath = path.join(testDir, 'split_source.lekha');
    buildMultiYearCompany(filePath);

    const splitRes = splitCompanyDatabase({
      sourcePath: filePath,
      splitDate: '2024-04-01'
    });
    expect(splitRes.success).toBe(true);
    expect(splitRes.prunedFromArchiveCount).toBe(1); // FY 24-25 sale removed from archive
    expect(splitRes.prunedFromActiveCount).toBe(3); // FY 22-23 + FY 23-24 vouchers removed from active

    // Archive has 3 older vouchers & ends on 2024-03-31
    const archDb = new Database(splitRes.archiveFilePath);
    try {
      const archCount = (archDb.prepare('SELECT COUNT(*) as c FROM vouchers').get() as any).c;
      expect(archCount).toBe(3);
      const archSettings = archDb.prepare('SELECT financial_year_end FROM settings LIMIT 1').get() as any;
      expect(archSettings.financial_year_end).toBe('2024-03-31');
    } finally {
      archDb.close();
    }

    // Active starts on 2024-04-01 with 1 voucher, carried stock (6 -> 4 pcs), and balanced TB/BS
    const actDb = new Database(splitRes.activeFilePath);
    try {
      const actCount = (actDb.prepare('SELECT COUNT(*) as c FROM vouchers').get() as any).c;
      expect(actCount).toBe(1);

      const stock = generateStockSummaryReport(actDb as any, { fromDate: '2024-04-01', toDate: '2025-03-31' });
      const steel = stock.find((s) => s.id === 'item_steel')!;
      expect(steel.openingQtyMilli).toBe(6000);
      expect(steel.outwardQtyMilli).toBe(2000);
      expect(steel.closingQtyMilli).toBe(4000);

      const tb = generateTrialBalanceReport(actDb as any, { fromDate: '2024-04-01', toDate: '2025-03-31' });
      expect(tb.isBalanced).toBe(true);

      const bs = generateBalanceSheetReport(actDb as any, { fromDate: '2024-04-01', toDate: '2025-03-31' });
      expect(bs.isBalanced).toBe(true);
      expect(bs.liabilities.totalLiabilitiesPaise).toBe(1070000);
    } finally {
      actDb.close();
    }
  });

  it('unlocks Year-End Closing view in v1.0 and shows Financial Years in PeriodModal', async () => {
    expect(isViewEnabled('yearEndClosing')).toBe(true);
    vi.spyOn(fyService, 'syncFinancialYears').mockResolvedValue([
      {
        id: 'fy_2022_23',
        label: 'FY 2022-23',
        start_date: '2022-04-01',
        end_date: '2023-03-31',
        status: 'open',
        closed_at: null,
        created_at: '',
        updated_at: ''
      }
    ]);

    render(<PeriodModal />);
    const fyBtn = await screen.findByRole('button', { name: /FY 2022-23/i });
    fireEvent.click(fyBtn);
    await waitFor(() => {
      const fromInput = screen.getByLabelText('Period From Date') as HTMLInputElement;
      expect(fromInput.value).toBe('01-04-2022');
    });
  });
});
