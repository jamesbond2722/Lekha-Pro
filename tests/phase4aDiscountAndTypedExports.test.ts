import { describe, it, expect } from 'vitest';
import { computeVoucherDiscountAndTotals } from '../src/components/vouchers/tradeDiscountEngine';
import { buildXlsxWorkbookBytes } from '../src/utils/xlsxWriter';
import { buildLedgerStatementExportData } from '../src/shared/registerExportBuilders';
import { mapSaveErrorToPlainEnglish } from '../src/utils/fileSaveHelper';

describe('Phase 4A: Discount & GST Model (DC1) + Typed Exports (E1 / E2)', () => {
  it('Case 1: single item ₹1,000 at 18% GST with 10% trade discount gives taxable ₹900, GST ₹162, net ₹1,062', () => {
    const res = computeVoucherDiscountAndTotals({
      voucherSide: 'sales',
      isInterstate: false,
      lines: [
        {
          lineId: 'l1',
          grossAmountPaise: 100000,
          lineDiscountPercent: 10,
          gstRatePercent: 18,
        },
      ],
    });

    expect(res.grossPaise).toBe(100000);
    expect(res.tradeDiscountTotalPaise).toBe(10000);
    expect(res.taxableTotalPaise).toBe(90000);
    expect(res.cgstTotalPaise).toBe(8100);
    expect(res.sgstTotalPaise).toBe(8100);
    expect(res.gstTotalPaise).toBe(16200);
    expect(res.netPayablePaise).toBe(106200);
  });

  it('Case 2 & 3: distributes ₹100 bill-level trade discount pro-rata across mixed GST rates accurately', () => {
    const res = computeVoucherDiscountAndTotals({
      voucherSide: 'sales',
      isInterstate: true,
      lines: [
        { lineId: 'l1', grossAmountPaise: 60000, gstRatePercent: 18 },
        { lineId: 'l2', grossAmountPaise: 40000, gstRatePercent: 5 },
      ],
      billTradeDiscountPaise: 10000,
    });

    expect(res.lines[0].billTradeDiscountSharePaise).toBe(6000);
    expect(res.lines[0].netTaxablePaise).toBe(54000);
    expect(res.lines[0].igstPaise).toBe(9720);

    expect(res.lines[1].billTradeDiscountSharePaise).toBe(4000);
    expect(res.lines[1].netTaxablePaise).toBe(36000);
    expect(res.lines[1].igstPaise).toBe(1800);

    expect(res.taxableTotalPaise).toBe(90000);
    expect(res.igstTotalPaise).toBe(11520);
    expect(res.netPayablePaise).toBe(101520);
  });

  it('Case 4 & 5: purchase mirror and post-supply cash discount leaving GST unchanged', () => {
    const res = computeVoucherDiscountAndTotals({
      voucherSide: 'purchase',
      isInterstate: true,
      lines: [{ lineId: 'l1', grossAmountPaise: 100000, gstRatePercent: 18 }],
      cashDiscountPaise: 2000,
    });

    expect(res.taxableTotalPaise).toBe(100000);
    expect(res.igstTotalPaise).toBe(18000);
    expect(res.netPayablePaise).toBe(116000);
    expect(res.cashDiscountCaNote).toContain('Section 15(3)');
  });

  it('produces typed Excel export with text voucher numbers (no 1,543.), blank zero cells, and numeric Dr/Cr balance (E2)', () => {
    const exportData = buildLedgerStatementExportData({
      cfg: {
        viewMode: 'vouchers',
        isDetailed: false,
        showRunningBalance: true,
        showNarration: true,
        showVoucherNo: true,
        showBillRefs: false,
        sortOrder: 'date_asc',
      },
      openingPaise: 0,
      closingPaise: 760435537,
      totalDrPaise: 760435537,
      totalCrPaise: 0,
      monthly: [],
      rows: [
        {
          id: 'r1',
          voucherId: 'v1',
          date: '2026-04-10',
          particulars: 'Sales Account',
          voucherType: 'Sales',
          voucherNumber: '1543',
          debitPaise: 760435537,
          creditPaise: 0,
          runningBalancePaise: 760435537,
          narration: 'Supply of machinery',
          entriesSummary: '',
        },
      ],
    });

    expect(exportData.transactionRowCount).toBe(1);
    const bytes = buildXlsxWorkbookBytes(
      { headers: exportData.headers, rows: exportData.rows, metaLines: [['Demo Traders']] },
      'Ledger',
      exportData.columnTypes,
    );
    const rawZipText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    expect(rawZipText).toContain('<t>1543</t>');
    expect(rawZipText).not.toContain('#,##0.##');
    expect(rawZipText).toContain('<autoFilter');
    expect(rawZipText).toContain('&quot; Dr&quot;');
  });

  it('translates OS save errors into plain-English accountant guidance (E1)', () => {
    expect(mapSaveErrorToPlainEnglish('EACCES: permission denied')).toContain('read-only');
  });
});
