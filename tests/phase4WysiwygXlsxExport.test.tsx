// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildBalanceSheetExportData,
  buildPnlExportData,
  buildTrialBalanceExportData
} from '../src/shared/reportExportBuilders';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';
import { buildXlsxWorkbookBytes } from '../src/utils/xlsxWriter';
import { buildFilteredExportMatrix } from '../src/utils/customExportEngine';
import { exportToXlsxXml } from '../src/services/exportService';
import type { BsView, PnlView } from '../src/components/reports/reportViewModels';

afterEach(() => {
  delete (window as any).lekhaDb;
  vi.clearAllMocks();
});

function extractZipFileText(zipBytes: Uint8Array, targetName: string): string {
  const dec = new TextDecoder();
  let pos = 0;
  while (pos + 30 < zipBytes.length) {
    const view = new DataView(zipBytes.buffer, zipBytes.byteOffset + pos);
    if (view.getUint32(0, true) !== 0x04034b50) break;
    const dataLen = view.getUint32(18, true);
    const nameLen = view.getUint16(26, true);
    const extraLen = view.getUint16(28, true);
    const name = dec.decode(zipBytes.slice(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    if (name === targetName) {
      return dec.decode(zipBytes.slice(dataStart, dataStart + dataLen));
    }
    pos = dataStart + dataLen;
  }
  return '';
}

describe('Phase 4: Side-by-Side T-Format, WYSIWYG Export & Styled XLSX Engine', () => {
  it('exports Balance Sheet T-Format side-by-side (Liabilities | Amount | | Assets | Amount) with aligned Totals', () => {
    const bs: BsView = {
      liabilities: {
        capitalAccountPaise: 5000000,
        loansLiabilityPaise: 1000000,
        sundryCreditorsPaise: 500000,
        dutiesAndTaxesPaise: 0,
        otherLiabilitiesPaise: 0,
        netProfitPaise: 500000,
        totalLiabilitiesPaise: 7000000
      },
      assets: {
        fixedAssetsPaise: 4000000,
        investmentsPaise: 0,
        closingStockPaise: 1500000,
        sundryDebtorsPaise: 1000000,
        bankAccountsPaise: 300000,
        cashInHandPaise: 200000,
        dutiesAndTaxesItcPaise: 0,
        otherAssetsPaise: 0,
        totalAssetsPaise: 7000000
      },
      differencePaise: 0,
      isBalanced: true
    };

    const payload = buildBalanceSheetExportData({
      icaiLines: [],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.balanceSheet, format: 'tformat' },
      expandedLines: new Set(),
      tformatBs: bs
    });

    expect(payload.headers).toEqual(['Liabilities', 'Amount (Rs)', '', 'Assets', 'Amount (Rs)']);
    const lastRow = payload.rows[payload.rows.length - 1];
    expect(lastRow).toEqual(['TOTAL LIABILITIES', '70000.00', '', 'TOTAL ASSETS', '70000.00']);
  });

  it('exports Profit & Loss T-Format side-by-side and honors expandedLines in ICAI mode', () => {
    const pnl: PnlView = {
      openingStockPaise: 100000,
      purchasesTotalPaise: 500000,
      directExpensesPaise: 50000,
      salesTotalPaise: 900000,
      directIncomesPaise: 0,
      closingStockPaise: 150000,
      grossProfitPaise: 400000,
      indirectIncomesPaise: 20000,
      indirectExpensesPaise: 120000,
      netProfitPaise: 300000
    };

    const tPayload = buildPnlExportData({
      icaiLines: [],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.pnl, format: 'tformat' },
      pnl
    });
    expect(tPayload.headers).toEqual(['Particulars (Dr / Expenses)', 'Amount (Rs)', '', 'Particulars (Cr / Income)', 'Amount (Rs)']);
    const lastRow = tPayload.rows[tPayload.rows.length - 1];
    expect(lastRow[0]).toBe('TOTAL DEBIT');
    expect(lastRow[3]).toBe('TOTAL CREDIT');
    expect(lastRow[1]).toBe(lastRow[4]);

    const icaiPayload = buildPnlExportData({
      icaiLines: [
        {
          lineCode: 'PNL_REV',
          label: 'Revenue from Operations',
          level: 1,
          isHeader: false,
          isTotal: false,
          currentAmountPaise: 900000,
          ledgers: [{ id: 'l1', name: 'GST Sales @18%', amountPaise: 900000 }]
        }
      ],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.pnl, format: 'icai', isDetailed: false },
      pnl,
      expandedLines: new Set(['PNL_REV'])
    });
    expect(icaiPayload.rows.some((r) => String(r[2]).includes('GST Sales @18%'))).toBe(true);
  });

  it('includes Difference in opening balances in Trial Balance export when active', () => {
    const out = buildTrialBalanceExportData({
      items: [
        {
          ledgerId: 'l1',
          ledgerName: 'Cash',
          groupId: 'g1',
          groupName: 'Cash-in-Hand',
          openingPaise: 100000,
          openingType: 'Dr',
          debitPaise: 0,
          creditPaise: 0,
          closingDrPaise: 100000,
          closingCrPaise: 0
        },
        {
          ledgerId: 'l2',
          ledgerName: 'Capital',
          groupId: 'g2',
          groupName: 'Capital Account',
          openingPaise: 673216,
          openingType: 'Cr',
          debitPaise: 0,
          creditPaise: 0,
          closingDrPaise: 0,
          closingCrPaise: 673216
        }
      ],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'ledger', showOpening: true },
      expandedGroups: new Set(),
      showOpeningDiffRow: true
    });
    expect(out.rows.some((r) => r[0] === 'Difference in opening balances' && r[2] === '5732.16')).toBe(true);
  });

  it('builds styled XLSX with merged header banner, filterSummary, auto-fit widths, and real numeric cells', () => {
    const matrix = buildFilteredExportMatrix(
      {
        reportKey: 'bs',
        title: 'Balance Sheet (T-Format Horizontal)',
        filename: 'BalanceSheet.csv',
        companyName: 'M.S.AGENCIES',
        periodLabel: 'As on 31-03-2026',
        filterSummary: 'Format: T-Format | Detailed',
        headers: ['Liabilities', 'Amount (Rs)', '', 'Assets', 'Amount (Rs)'],
        rows: [
          ['Capital Account', '50000.00', '', 'Fixed Assets', '50000.00'],
          ['TOTAL LIABILITIES', '50000.00', '', 'TOTAL ASSETS', '50000.00']
        ]
      },
      {
        format: 'xlsx',
        preset: 'all',
        selectedColumns: ['Liabilities', 'Amount (Rs)', '', 'Assets', 'Amount (Rs)'],
        includeCompanyHeader: true,
        includeTotalRows: true
      }
    );

    const bytes = buildXlsxWorkbookBytes(matrix, 'Balance Sheet');
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    const sheetXml = extractZipFileText(bytes, 'xl/worksheets/sheet1.xml');
    const stylesXml = extractZipFileText(bytes, 'xl/styles.xml');
    expect(sheetXml).toContain('M.S.AGENCIES');
    expect(sheetXml).toContain('Applied View &amp; Filters: Format: T-Format | Detailed');
    expect(sheetXml).toContain('<mergeCells');
    expect(sheetXml).toContain('<cols>');
    expect(sheetXml).toContain('<v>50000</v>');
    expect(stylesXml).toContain('FF1E3A5F');
    expect(stylesXml).toContain('#,##,##0.00');
  });

  it('routes exportToXlsxXml through native Electron saveXlsxFile with real XLSX bytes', () => {
    const saveSpy = vi.fn().mockResolvedValue({ success: true, filePath: 'C:/tmp/test.xlsx' });
    (window as any).lekhaDb = { saveXlsxFile: saveSpy, query: vi.fn().mockResolvedValue([]) };

    exportToXlsxXml({
      reportId: 'sales_reg',
      title: 'Sales Register',
      companyName: 'M.S.AGENCIES',
      columns: [
        { key: 'party', label: 'Party Name', type: 'text' },
        { key: 'amt', label: 'Amount (Rs)', type: 'money', total: true }
      ],
      rows: [{ party: 'Dr Sanjay', amt: 1603500 }],
      totals: { amt: 1603500 }
    });

    expect(saveSpy).toHaveBeenCalledTimes(1);
    const [fileName, byteArr] = saveSpy.mock.calls[0];
    expect(fileName).toMatch(/^Sales_Register_.*\.xlsx$/);
    expect(byteArr[0]).toBe(0x50);
    expect(byteArr[1]).toBe(0x4b);
  });
});
