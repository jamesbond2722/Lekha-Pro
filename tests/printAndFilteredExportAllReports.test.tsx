// @vitest-environment jsdom
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildBalanceSheetExportData,
  buildDayBookExportData,
  buildLedgerStatementExportData,
  buildPnlExportData,
  buildTrialBalanceExportData
} from '../src/shared/reportExportBuilders';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';

describe('Global Print CSS & Filter/Summary-Consistent Report Exports', () => {
  it('ensures @media print does not unconditionally hide non-invoice report screens', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const printIdx = css.indexOf('@media print');
    expect(printIdx).toBeGreaterThan(-1);
    const printCss = css.slice(printIdx);

    expect(printCss).not.toMatch(/^\s*body\s*\*\s*\{/m);
    expect(printCss).toContain('body:has(#print-area) *');
    expect(printCss).toContain('overflow: visible !important');
    expect(printCss).toContain('height: auto !important');
  });

  it('exports Trial Balance matching Condensed vs Expanded Groups vs Detailed vs F12 columns & filtered totals', () => {
    const filteredDebtorsAndExpenses: any[] = [
      {
        ledgerId: 'l1',
        ledgerName: 'Alpha Traders',
        groupId: 'g1',
        groupName: 'Sundry Debtors',
        openingPaise: 50000,
        openingType: 'Dr',
        debitPaise: 100000,
        creditPaise: 20000,
        closingDrPaise: 130000,
        closingCrPaise: 0
      },
      {
        ledgerId: 'l2',
        ledgerName: 'Office Rent',
        groupId: 'g2',
        groupName: 'Indirect Expenses',
        openingPaise: 0,
        openingType: 'Dr',
        debitPaise: 25000,
        creditPaise: 0,
        closingDrPaise: 25000,
        closingCrPaise: 0
      }
    ];

    // 1. Condensed Group Summary -> zero child ledger rows!
    const condensed = buildTrialBalanceExportData({
      items: filteredDebtorsAndExpenses,
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'group', isDetailed: false },
      expandedGroups: new Set()
    });
    expect(condensed.rows).toHaveLength(3); // 2 Group rows + 1 TOTAL row
    expect(condensed.rows.some((r) => String(r[0]).includes('Alpha Traders'))).toBe(false);
    expect(condensed.rows[2][0]).toBe('TOTAL (Filtered)');

    // 2. Only 'Sundry Debtors' expanded -> Alpha Traders exported, Office Rent stays summarized!
    const partialExpand = buildTrialBalanceExportData({
      items: filteredDebtorsAndExpenses,
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'group', isDetailed: false },
      expandedGroups: new Set(['Sundry Debtors'])
    });
    expect(partialExpand.rows).toHaveLength(4); // Debtors group + Alpha Traders + Indirect Expenses group + TOTAL
    expect(partialExpand.rows.some((r) => String(r[0]).includes('Alpha Traders'))).toBe(true);
    expect(partialExpand.rows.some((r) => String(r[0]).includes('Office Rent'))).toBe(false);

    // 3. F12 hidden Opening columns & Detailed ON -> respects columns and shows all ledgers
    const detailedNoOp = buildTrialBalanceExportData({
      items: filteredDebtorsAndExpenses,
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'group', isDetailed: true, showOpening: false },
      expandedGroups: new Set()
    });
    expect(detailedNoOp.headers.some((h) => h.includes('Opening'))).toBe(false);
    expect(detailedNoOp.rows).toHaveLength(5);
  });

  it('exports Balance Sheet & P&L matching ICAI condensed/detailed vs T-Format', () => {
    const icaiLines: any[] = [
      {
        lineCode: 'BS.A.C.TR',
        label: 'Trade Receivables',
        currentAmountPaise: 250000,
        ledgers: [{ name: 'Buyer A', amountPaise: 250000 }]
      }
    ];

    const bsCondensed = buildBalanceSheetExportData({
      icaiLines,
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.balanceSheet, format: 'icai', isDetailed: false },
      expandedLines: new Set(),
      tformatBs: {
        liabilities: { capitalAccountPaise: 100000, netProfitPaise: 0, loansLiabilityPaise: 0, sundryCreditorsPaise: 0, dutiesAndTaxesPaise: 0, otherLiabilitiesPaise: 0, totalLiabilitiesPaise: 100000 },
        assets: { fixedAssetsPaise: 0, investmentsPaise: 0, closingStockPaise: 0, sundryDebtorsPaise: 250000, bankAccountsPaise: 0, cashInHandPaise: 0, totalAssetsPaise: 250000 }
      } as any
    });
    expect(bsCondensed.rows).toHaveLength(1);

    const bsTformat = buildBalanceSheetExportData({
      icaiLines,
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.balanceSheet, format: 'tformat', isDetailed: false },
      expandedLines: new Set(),
      tformatBs: {
        liabilities: { capitalAccountPaise: 100000, netProfitPaise: 0, loansLiabilityPaise: 0, sundryCreditorsPaise: 0, dutiesAndTaxesPaise: 0, otherLiabilitiesPaise: 0, totalLiabilitiesPaise: 100000 },
        assets: { fixedAssetsPaise: 0, investmentsPaise: 0, closingStockPaise: 0, sundryDebtorsPaise: 250000, bankAccountsPaise: 0, cashInHandPaise: 0, totalAssetsPaise: 250000 }
      } as any
    });
    expect(bsTformat.headers).toEqual(['Liabilities', 'Amount (Rs)', '', 'Assets', 'Amount (Rs)']);
    expect(bsTformat.rows.some((r) => String(r[3]).includes('Sundry Debtors'))).toBe(true);

    const pnlDetailed = buildPnlExportData({
      icaiLines: [{ lineCode: 'PL.INC', label: 'Revenue', currentAmountPaise: 500000, ledgers: [{ name: 'Sales', amountPaise: 500000 }] } as any],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.pnl, format: 'icai', isDetailed: true },
      pnl: { salesTotalPaise: 500000, closingStockPaise: 0, openingStockPaise: 0, purchasesTotalPaise: 0, directExpensesPaise: 0, grossProfitPaise: 500000, indirectIncomesPaise: 0, indirectExpensesPaise: 0, netProfitPaise: 500000 }
    });
    expect(pnlDetailed.rows).toHaveLength(2);
  });

  it('exports Ledger Statement Monthly Summary vs Detailed Vouchers and Day Book with F12 columns', () => {
    const monthlyCsv = buildLedgerStatementExportData({
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.ledgerStatement, viewMode: 'monthly' },
      rows: [],
      monthly: [{ monthKey: '2026-04', monthLabel: 'Apr 2026', fromDate: '2026-04-01', toDate: '2026-04-30', debitPaise: 10000, creditPaise: 0, closingPaise: 10000 }],
      openingPaise: 0,
      closingPaise: 10000,
      totalDrPaise: 10000,
      totalCrPaise: 0
    });
    expect(monthlyCsv.headers[0]).toBe('Month');
    expect(monthlyCsv.rows[0][0]).toBe('Apr 2026');

    const dayBookNoNarr = buildDayBookExportData({
      filtered: [
        {
          id: 'v1',
          voucherNumber: 'S-1',
          voucherType: 'Sales',
          date: '2026-04-05',
          partyName: 'Buyer 1',
          narration: 'Hidden narration',
          totalAmountPaise: 10000,
          entries: [{ ledgerId: 'l1', ledgerName: 'Buyer 1', type: 'Dr', amountPaise: 10000 }]
        } as any
      ],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.daybook, showNarration: false, isDetailed: false },
      totalFilteredPaise: 10000
    });
    expect(dayBookNoNarr.headers).not.toContain('Narration');
    expect(dayBookNoNarr.rows[1][3]).toBe('TOTAL (1 vouchers)');
  });
});
