import { describe, expect, it } from 'vitest';
import { buildGstr2bImportPreview } from '../../src/components/gst/gstr2b/Gstr2bImportButton';
import {
  buildItcReversalVoucherInput,
  validateItcLedgerMapping,
} from '../../electron/engine/gst/itcReversalJournalBuilder';
import { autoSuggestItcLedgers } from '../../src/components/gst/itcReversal/ItcLedgerMappingCard';

describe('Batch 3B: GSTR-2B import preview and mismatch detection', () => {
  it('flags GSTIN and return period mismatches and aggregates paise totals', () => {
    const preview = buildGstr2bImportPreview({
      fileName: 'GSTR2B_032026.xlsx',
      detectedGstin: '27ABCDE1234F1Z0',
      detectedPeriod: '022026',
      expectedGstin: '29ABCDE1234F1ZW',
      expectedPeriod: '032026',
      records: [
        {
          gstin: '27ABCDE1234F1Z0',
          supplierName: 'Supplier A',
          invoiceNo: 'INV-1',
          invoiceDate: '2026-03-10',
          invoiceType: 'R',
          invoiceValuePaise: 118000,
          taxableValuePaise: 100000,
          igstPaise: 18000,
          cgstPaise: 0,
          sgstPaise: 0,
          cessPaise: 0,
          filingPeriod: '032026',
          docSection: 'B2B',
          itcAvailable: true,
        },
      ],
      warnings: [],
    });

    expect(preview.gstinMismatch).toBe(true);
    expect(preview.periodMismatch).toBe(true);
    expect(preview.totalTaxablePaise).toBe(100000);
    expect(preview.totalTaxPaise).toBe(18000);
    expect(preview.sectionCounts.B2B).toBe(1);
  });
});

describe('Batch 3D: ITC reversal ledger mapping & balanced journal builder', () => {
  it('rejects posting when required ITC reversal ledgers are unmapped', () => {
    const res = validateItcLedgerMapping(
      { expenseLedgerId: 'led_exp', inputIgstLedgerId: '' },
      { igstPaise: 5000, cgstPaise: 2500, sgstPaise: 2500, cessPaise: 0 }
    );
    expect(res.valid).toBe(false);
    expect(res.missingFields).toEqual(['Input IGST Ledger', 'Input CGST Ledger', 'Input SGST Ledger']);
  });

  it('builds a balanced Dr/Cr Journal input in integer paise', () => {
    const vch = buildItcReversalVoucherInput({
      period: '032026',
      dateIso: '2026-03-31',
      ruleCode: 'RULE_42',
      reversal: { igstPaise: 4000, cgstPaise: 3000, sgstPaise: 3000, cessPaise: 0 },
      mapping: {
        expenseLedgerId: 'led_exp',
        inputIgstLedgerId: 'led_igst',
        inputCgstLedgerId: 'led_cgst',
        inputSgstLedgerId: 'led_sgst',
      },
      narration: 'Rule 42 ITC Reversal',
      performedBy: 'owner',
    });

    const totalDr = vch.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = vch.entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    expect(totalDr).toBe(10000);
    expect(totalCr).toBe(10000);
    expect(totalDr).toBe(totalCr);
  });

  it('auto-suggests ITC reversal ledgers from company chart of accounts', () => {
    const suggested = autoSuggestItcLedgers([
      { id: '1', name: 'ITC Reversal Expense' },
      { id: '2', name: 'Input IGST @18%' },
      { id: '3', name: 'Input CGST @9%' },
      { id: '4', name: 'Input SGST @9%' },
    ]);
    expect(suggested.expenseLedgerId).toBe('1');
    expect(suggested.inputIgstLedgerId).toBe('2');
    expect(suggested.inputCgstLedgerId).toBe('3');
    expect(suggested.inputSgstLedgerId).toBe('4');
  });
});
