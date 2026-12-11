import { describe, expect, it } from 'vitest';
import { validateRule46Invoice } from '../electron/engine/gst/rule46Validator';
import { applyExportIgstZero } from '../electron/engine/gst/gstr1EnginePatch';
import {
  assembleTable4,
  checkTable4CInvariant,
  table4CHasNegative,
} from '../electron/engine/gst/gstr3bEnginePatch';
import {
  reconcileBooksAndGst,
  type ReconcileInputs,
} from '../electron/engine/gst/gstAccountingReconcileEngine';
import type { Rule46InvoiceInput } from '../src/shared/gstBatch2Types';

function mkInvoice(overrides: Partial<Rule46InvoiceInput> = {}): Rule46InvoiceInput {
  return {
    documentType: 'invoice',
    voucherDate: '2026-04-15',
    serialNo: 'INV-001',
    supplierGstin: '27ABCDE1234F1Z5',
    recipientGstin: '29ABCDE5678G1Z9',
    placeOfSupplyCode: '29',
    supplierStateCode: '27',
    annualTurnoverPaise: 10_00_00_000,
    lines: [
      { hsn: '84713010', isService: false, taxablePaise: 100000, qtyMilli: 1000, gstRatePercent: 18 },
    ],
    ...overrides,
  };
}

describe('Batch 2 - Rule 46 validator', () => {
  it('accepts a well-formed B2B invoice', () => {
    const r = validateRule46Invoice(mkInvoice());
    expect(r.ok).toBe(true);
    expect(r.errors.length).toBe(0);
  });

  it('rejects serial with invalid characters', () => {
    const r = validateRule46Invoice(mkInvoice({ serialNo: 'INV@001' }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_SERIAL')).toBe(true);
  });

  it('rejects serial > 16 chars', () => {
    const r = validateRule46Invoice(mkInvoice({ serialNo: 'A'.repeat(17) }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_SERIAL')).toBe(true);
  });

  it('rejects invalid supplier GSTIN', () => {
    const r = validateRule46Invoice(mkInvoice({ supplierGstin: 'INVALID' }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_SUPPLIER_GSTIN')).toBe(true);
  });

  it('rejects invalid recipient GSTIN on B2B', () => {
    const r = validateRule46Invoice(mkInvoice({ recipientGstin: '29ABC' }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_RECIPIENT_GSTIN')).toBe(true);
  });

  it('requires Name+Address+State for B2C >= 50,000', () => {
    const r = validateRule46Invoice(mkInvoice({
      recipientGstin: undefined,
      recipientName: undefined,
      lines: [{ hsn: '84713010', isService: false, taxablePaise: 50_00_000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_B2C_NAME_ADDR')).toBe(true);
  });

  it('accepts B2C >= 50,000 with Name+Address+State', () => {
    const r = validateRule46Invoice(mkInvoice({
      recipientGstin: undefined,
      recipientName: 'Walk-in Customer',
      recipientAddress: '12 MG Road, Bengaluru',
      recipientStateCode: '29',
      lines: [{ hsn: '84713010', isService: false, taxablePaise: 50_00_000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(true);
  });

  it('enforces 6 HSN digits when ATO > 5 Cr', () => {
    const r = validateRule46Invoice(mkInvoice({
      annualTurnoverPaise: 6_00_00_000_00,
      lines: [{ hsn: '8471', isService: false, taxablePaise: 100000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_HSN_DIGITS')).toBe(true);
  });

  it('enforces 4 HSN digits on B2B when ATO <= 5 Cr', () => {
    const r = validateRule46Invoice(mkInvoice({
      annualTurnoverPaise: 4_00_00_000_00,
      lines: [{ hsn: '84', isService: false, taxablePaise: 100000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_HSN_DIGITS')).toBe(true);
  });

  it('enforces 6 SAC digits for services', () => {
    const r = validateRule46Invoice(mkInvoice({
      lines: [{ hsn: '9983', isService: true, taxablePaise: 100000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_HSN_DIGITS')).toBe(true);
  });

  it('rejects negative taxable on a line', () => {
    const r = validateRule46Invoice(mkInvoice({
      lines: [{ hsn: '84713010', isService: false, taxablePaise: -100, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_TAXABLE_NEG')).toBe(true);
  });

  it('rejects float qty_milli', () => {
    const r = validateRule46Invoice(mkInvoice({
      lines: [{ hsn: '84713010', isService: false, taxablePaise: 100000, qtyMilli: 1000.5, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_QTY_NEG')).toBe(true);
  });

  it('warns on Sec 34(2) CN cutoff past 30-Nov', () => {
    const r = validateRule46Invoice(mkInvoice({
      documentType: 'credit_note',
      voucherDate: '2027-12-15',
      originalInvoiceDate: '2026-04-10',
    }));
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.code === 'SEC_34_2_CN_CUTOFF')).toBe(true);
  });

  it('financial CN skips HSN digits error and warns Circular 251', () => {
    const r = validateRule46Invoice(mkInvoice({
      documentType: 'credit_note',
      isFinancialCn: true,
      lines: [{ hsn: '', isService: false, taxablePaise: 100, qtyMilli: 1000, gstRatePercent: 0 }],
    }));
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.code === 'CIRCULAR_251_COMPLIANCE')).toBe(true);
  });

  it('GSTR-9 filing date overrides 30-Nov cutoff', () => {
    const r = validateRule46Invoice(mkInvoice({
      documentType: 'credit_note',
      voucherDate: '2027-10-15',
      originalInvoiceDate: '2026-04-10',
      gstr9FilingDate: '2027-09-15',
    }));
    expect(r.warnings.some((w) => w.code === 'SEC_34_2_CN_CUTOFF')).toBe(true);
  });
});

describe('Batch 2 - Export IGST zeroing', () => {
  it('EXPWOP zeroes IGST on every line, preserves taxable + rate', () => {
    const lines = [
      { igst_paise: 1800, taxable_paise: 10000, rate_bp: 1800 },
      { igst_paise: 900, taxable_paise: 5000, rate_bp: 1800 },
    ];
    const r = applyExportIgstZero(lines, 'EXPWOP');
    expect(r.zeroed).toBe(true);
    expect(r.lines[0].igst_paise).toBe(0);
    expect(r.lines[0].taxable_paise).toBe(10000);
    expect(r.lines[0].rate_bp).toBe(1800);
    expect(r.warnings[0].code).toBe('EXPORT_IGST_ZEROED');
  });

  it('SEZWOP behaves the same as EXPWOP', () => {
    const r = applyExportIgstZero([{ igst_paise: 100, taxable_paise: 1000, rate_bp: 1800 }], 'SEZWOP');
    expect(r.lines[0].igst_paise).toBe(0);
  });

  it('EXPWP leaves IGST untouched', () => {
    const r = applyExportIgstZero([{ igst_paise: 1800, taxable_paise: 10000, rate_bp: 1800 }], 'EXPWP');
    expect(r.zeroed).toBe(false);
    expect(r.lines[0].igst_paise).toBe(1800);
  });

  it('null exportType is a NOOP', () => {
    const r = applyExportIgstZero([{ igst_paise: 1800, taxable_paise: 10000, rate_bp: 1800 }], null);
    expect(r.zeroed).toBe(false);
    expect(r.lines[0].igst_paise).toBe(1800);
  });
});

describe('Batch 2 - Table 4 assembly', () => {
  it('fills 4(A) through 4(D) and 4(C) = 4(A) âˆ’ 4(B)(1) âˆ’ 4(B)(2)', () => {
    const t = assembleTable4(null, {
      availableAllOther: { igstPaise: 5000, cgstPaise: 2000, sgstPaise: 2000, cessPaise: 0 },
      reversedRule42_43: { igstPaise: 500, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      reversedOthers: { igstPaise: 0, cgstPaise: 100, sgstPaise: 100, cessPaise: 0 },
    });
    expect(t.A_total.igstPaise).toBe(5000);
    expect(t.C_netItc.igstPaise).toBe(4500);
    expect(t.C_netItc.cgstPaise).toBe(1900);
    expect(t.C_netItc.sgstPaise).toBe(1900);
  });

  it('detects Table 4(C) != Books Input GST', () => {
    const t = assembleTable4(null, {
      availableAllOther: { igstPaise: 5000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
    });
    const violations = checkTable4CInvariant(t, { igstPaise: 4000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 });
    expect(violations.length).toBe(1);
    expect(violations[0].head).toBe('igst');
    expect(violations[0].deltaPaise).toBe(1000);
  });

  it('flags negative 4(C) per head', () => {
    const t = assembleTable4(null, {
      availableAllOther: { igstPaise: 1000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      reversedRule42_43: { igstPaise: 2000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
    });
    expect(table4CHasNegative(t)).toBe(true);
  });

  it('17(5) blocked credit belongs in 4(B)(1), never 4(D)(1)', () => {
    const t = assembleTable4(null, {
      availableAllOther: { igstPaise: 10000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      reversedRule42_43: { igstPaise: 3000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      reclaimedFromEarlierB2: { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
    });
    expect(t.D1_reclaimedFromEarlierB2.igstPaise).toBe(0);
    expect(t.B1_permanent.igstPaise).toBe(3000);
  });
});

describe('Batch 2 - Books-GST reconciliation', () => {
  function mkInput(overrides: Partial<ReconcileInputs> = {}): ReconcileInputs {
    return {
      period: '032026',
      books: {
        salesTaxablePaise: 1000000,
        outputIgstPaise: 0,
        outputCgstPaise: 90000,
        outputSgstPaise: 90000,
        outputCessPaise: 0,
        purchasesTaxablePaise: 500000,
        rcmInwardPaise: 0,
        inputIgstPaise: 45000,
        inputCgstPaise: 45000,
        inputSgstPaise: 45000,
        inputCessPaise: 0,
      },
      gstr1: {
        taxablePaise: 1000000,
        igstPaise: 0,
        cgstPaise: 90000,
        sgstPaise: 90000,
        cessPaise: 0,
      },
      gstr3b: {
        outwardTaxablePaise: 1000000,
        outwardIgstPaise: 0,
        outwardCgstPaise: 90000,
        outwardSgstPaise: 90000,
        outwardCessPaise: 0,
        rcmInwardTaxablePaise: 0,
        netItcIgstPaise: 45000,
        netItcCgstPaise: 45000,
        netItcSgstPaise: 45000,
        netItcCessPaise: 0,
      },
      ...overrides,
    };
  }

  it('reports no breach when books == GSTR-1 == GSTR-3B', () => {
    const r = reconcileBooksAndGst(mkInput());
    expect(r.rule88cBreach).toBe(false);
    expect(r.rule88dBreach).toBe(false);
    expect(r.gstr1Vs3bHardLockBreach).toBe(false);
  });

  it('flags Rule 88C when output GST mismatch > tolerance', () => {
    const r = reconcileBooksAndGst(mkInput({
      books: { ...mkInput().books, outputCgstPaise: 80000 },
    }));
    expect(r.rule88cBreach).toBe(true);
    expect(r.warnings.some((w) => w.code === 'RULE_88C_DRC_01B')).toBe(true);
  });

  it('flags Rule 88D when input GST mismatch > tolerance', () => {
    const r = reconcileBooksAndGst(mkInput({
      books: { ...mkInput().books, inputCgstPaise: 30000 },
    }));
    expect(r.rule88dBreach).toBe(true);
    expect(r.warnings.some((w) => w.code === 'RULE_88D_DRC_01C')).toBe(true);
  });

  it('flags hard-lock when GSTR-1 vs GSTR-3B disagree', () => {
    const r = reconcileBooksAndGst(mkInput({
      gstr3b: { ...mkInput().gstr3b, outwardCgstPaise: 100000 },
    }));
    expect(r.gstr1Vs3bHardLockBreach).toBe(true);
    expect(r.warnings.some((w) => w.code === 'GSTR1_VS_3B_HARDLOCK')).toBe(true);
  });

  it('RCM informational note when 3.1(d) present', () => {
    const r = reconcileBooksAndGst(mkInput({
      gstr3b: { ...mkInput().gstr3b, rcmInwardTaxablePaise: 100000 },
    }));
    expect(r.warnings.some((w) => w.code === 'RCM_100_CASH')).toBe(true);
  });

  it('tolerance absorbs small variances', () => {
    const r = reconcileBooksAndGst(mkInput({
      books: { ...mkInput().books, outputCgstPaise: 90001 },
      tolerancePaise: 5,
    }));
    expect(r.rule88cBreach).toBe(false);
  });
});
