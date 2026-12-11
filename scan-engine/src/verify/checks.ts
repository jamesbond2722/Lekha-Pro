// path: src/verify/checks.ts
import type { Issue, ScanInvoice, Paise, Bp } from '../core/types';
import { isKnownRate } from '../gst/rates';
import { validateGstin } from '../gst/gstin';
import { decideTaxMode } from '../gst/placeOfSupply';

export interface CheckResult {
  code: string;
  passed: boolean;
  issues: Issue[];
}

const ONE_PAISE = 1;

function issue(code: string, severity: Issue['severity'], message: string, field?: string): Issue {
  return { code, severity, message, field };
}

export function V01_lineMath(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  for (const l of inv.lines) {
    if (l.qtyMilli.value === null || l.ratePaise.value === null) continue;
    if (l.taxableValuePaise.value === null) continue;
    const qty = l.qtyMilli.value;
    const rate = l.ratePaise.value;
    const disc = l.discountPaise.value ?? 0;
    const expected = Math.floor((qty * rate + 500) / 1000) - disc;
    if (Math.abs(expected - l.taxableValuePaise.value) > ONE_PAISE) {
      issues.push(issue('V01_LINE_MATH', 'block',
        `Line ${l.lineNo}: qty*rate - disc = ${expected} but taxable = ${l.taxableValuePaise.value}`,
        'taxableValuePaise'));
    }
  }
  return { code: 'V01', passed: issues.length === 0, issues };
}

export function V02_lineTax(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  for (const l of inv.lines) {
    if (l.taxableValuePaise.value === null || l.gstRateBp.value === null) continue;
    const taxable = l.taxableValuePaise.value;
    const rate = l.gstRateBp.value;
    const expected = Math.round((taxable * rate) / 10000);
    const printed = (l.cgstPaise.value ?? 0) + (l.sgstPaise.value ?? 0) + (l.igstPaise.value ?? 0) + (l.cessPaise.value ?? 0);
    if (expected > 0 && printed > 0 && Math.abs(expected - printed) > Math.max(1, Math.ceil(expected / 100))) {
      issues.push(issue('V02_LINE_TAX', 'warn',
        `Line ${l.lineNo}: taxable*rate = ${expected} but printed tax = ${printed}`,
        'gstRateBp'));
    }
  }
  return { code: 'V02', passed: issues.length === 0, issues };
}

export function V03_lineTotal(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  for (const l of inv.lines) {
    if (l.taxableValuePaise.value === null || l.amountPaise.value === null) continue;
    const tax = (l.cgstPaise.value ?? 0) + (l.sgstPaise.value ?? 0) + (l.igstPaise.value ?? 0) + (l.cessPaise.value ?? 0);
    const expected = l.taxableValuePaise.value + tax;
    if (Math.abs(expected - l.amountPaise.value) > ONE_PAISE) {
      issues.push(issue('V03_LINE_TOTAL', 'warn',
        `Line ${l.lineNo}: taxable + tax = ${expected} but amount = ${l.amountPaise.value}`,
        'amountPaise'));
    }
  }
  return { code: 'V03', passed: issues.length === 0, issues };
}

export function V04_sumLinesTaxable(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.totals.taxableTotal.value === null) return { code: 'V04', passed: false, issues: [] };
  const sum = inv.lines.reduce((s, l) => s + (l.taxableValuePaise.value ?? 0), 0)
    + inv.charges.filter(c => c.kind !== 'discount' && c.kind !== 'roundoff' && c.kind !== 'tcs').reduce((s, c) => s + c.amountPaise, 0);
  if (Math.abs(sum - inv.totals.taxableTotal.value) > ONE_PAISE) {
    issues.push(issue('V04_SUM_LINES_TAXABLE', 'warn',
      `Sum of line taxable (${sum}) != totals taxable (${inv.totals.taxableTotal.value})`,
      'taxableTotal'));
  }
  return { code: 'V04', passed: issues.length === 0, issues };
}

export function V05_sumTax(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  const lineCgst = inv.lines.reduce((s, l) => s + (l.cgstPaise.value ?? 0), 0);
  const lineSgst = inv.lines.reduce((s, l) => s + (l.sgstPaise.value ?? 0), 0);
  const lineIgst = inv.lines.reduce((s, l) => s + (l.igstPaise.value ?? 0), 0);
  const lineCess = inv.lines.reduce((s, l) => s + (l.cessPaise.value ?? 0), 0);
  if (inv.totals.cgst.value !== null && Math.abs(lineCgst - inv.totals.cgst.value) > ONE_PAISE) {
    issues.push(issue('V05_SUM_CGST', 'warn', `Line CGST sum (${lineCgst}) != totals CGST (${inv.totals.cgst.value})`));
  }
  if (inv.totals.sgst.value !== null && Math.abs(lineSgst - inv.totals.sgst.value) > ONE_PAISE) {
    issues.push(issue('V05_SUM_SGST', 'warn', `Line SGST sum (${lineSgst}) != totals SGST (${inv.totals.sgst.value})`));
  }
  if (inv.totals.igst.value !== null && Math.abs(lineIgst - inv.totals.igst.value) > ONE_PAISE) {
    issues.push(issue('V05_SUM_IGST', 'warn', `Line IGST sum (${lineIgst}) != totals IGST (${inv.totals.igst.value})`));
  }
  if (inv.totals.cess.value !== null && Math.abs(lineCess - inv.totals.cess.value) > ONE_PAISE) {
    issues.push(issue('V05_SUM_CESS', 'warn', `Line cess sum (${lineCess}) != totals cess (${inv.totals.cess.value})`));
  }
  return { code: 'V05', passed: issues.length === 0, issues };
}

export function V06_grandTotal(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.totals.grandTotal.value === null) return { code: 'V06', passed: false, issues: [] };
  const taxable = inv.totals.taxableTotal.value ?? 0;
  const cgst = inv.totals.cgst.value ?? 0;
  const sgst = inv.totals.sgst.value ?? 0;
  const igst = inv.totals.igst.value ?? 0;
  const cess = inv.totals.cess.value ?? 0;
  const round = inv.totals.roundOff.value ?? 0;
  const charges = inv.charges.filter(c => c.kind !== 'roundoff').reduce((s, c) => s + c.amountPaise, 0);
  const expected = taxable + cgst + sgst + igst + cess + round + charges;
  if (Math.abs(expected - inv.totals.grandTotal.value) > ONE_PAISE) {
    issues.push(issue('V06_GRAND_TOTAL', 'block',
      `Computed grand total (${expected}) != printed (${inv.totals.grandTotal.value})`, 'grandTotal'));
  }
  return { code: 'V06', passed: issues.length === 0, issues };
}

export function V07_roundOffLimit(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  const r = inv.totals.roundOff.value;
  if (r === null) return { code: 'V07', passed: true, issues };
  if (Math.abs(r) > 100) {
    issues.push(issue('V07_ROUNDOFF_LIMIT', 'warn',
      `Round-off ${r} exceeds 100 paise limit`, 'roundOff'));
  }
  return { code: 'V07', passed: issues.length === 0, issues };
}

export function V08_wordsMatch(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.totals.amountInWords.value === null || inv.totals.grandTotal.value === null) {
    return { code: 'V08', passed: false, issues: [] };
  }
  if (Math.abs(inv.totals.amountInWords.value - inv.totals.grandTotal.value) > ONE_PAISE) {
    issues.push(issue('V08_WORDS_MISMATCH', 'block',
      `Amount in words (${inv.totals.amountInWords.value}) != grand total (${inv.totals.grandTotal.value})`,
      'amountInWords'));
  }
  return { code: 'V08', passed: issues.length === 0, issues };
}

export function V09_hsnSummary(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (!inv.totals.hsnSummary || !inv.totals.hsnSummary.length) return { code: 'V09', passed: false, issues };
  const byHsn = new Map<string, number>();
  for (const l of inv.lines) {
    if (!l.hsn.value || l.taxableValuePaise.value === null) continue;
    byHsn.set(l.hsn.value, (byHsn.get(l.hsn.value) ?? 0) + l.taxableValuePaise.value);
  }
  for (const row of inv.totals.hsnSummary) {
    const lineSum = byHsn.get(row.hsn) ?? 0;
    if (lineSum > 0 && Math.abs(lineSum - row.taxablePaise) > ONE_PAISE) {
      issues.push(issue('V09_HSN_SUMMARY', 'warn',
        `HSN ${row.hsn}: line sum ${lineSum} != summary ${row.taxablePaise}`));
    }
  }
  return { code: 'V09', passed: issues.length === 0, issues };
}

export function V10_taxType(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.taxMode === 'unknown') return { code: 'V10', passed: false, issues };
  const hasIntra = (inv.totals.cgst.value ?? 0) > 0 || (inv.totals.sgst.value ?? 0) > 0;
  const hasInter = (inv.totals.igst.value ?? 0) > 0;
  if (inv.taxMode === 'intra' && hasInter) {
    issues.push(issue('V10_TAX_TYPE', 'block', 'CGST/SGST expected (intra-state) but IGST present'));
  }
  if (inv.taxMode === 'inter' && hasIntra) {
    issues.push(issue('V10_TAX_TYPE', 'block', 'IGST expected (inter-state) but CGST/SGST present'));
  }
  return { code: 'V10', passed: issues.length === 0, issues };
}

export function V11_cgstEqSgst(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.totals.cgst.value === null || inv.totals.sgst.value === null) return { code: 'V11', passed: false, issues };
  if (Math.abs(inv.totals.cgst.value - inv.totals.sgst.value) > ONE_PAISE) {
    issues.push(issue('V11_CGST_SGST_EQ', 'warn',
      `CGST ${inv.totals.cgst.value} != SGST ${inv.totals.sgst.value}`));
  }
  return { code: 'V11', passed: issues.length === 0, issues };
}

export function V12_rateKnown(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  const date = inv.invoiceDate.value;
  if (!date) return { code: 'V12', passed: false, issues };
  for (const l of inv.lines) {
    if (l.gstRateBp.value === null) continue;
    if (!isKnownRate(l.gstRateBp.value, date)) {
      issues.push(issue('V12_RATE_UNKNOWN', 'warn',
        `Line ${l.lineNo}: GST rate ${l.gstRateBp.value / 100}% not in dated table for ${date}`));
    }
  }
  return { code: 'V12', passed: issues.length === 0, issues };
}

export function V13_gstinValid(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.supplier.gstin.value) {
    const r = validateGstin(inv.supplier.gstin.value);
    if (!r.valid) {
      issues.push(issue('V13_SUPPLIER_GSTIN', 'block',
        `Supplier GSTIN ${inv.supplier.gstin.value} failed validation`, 'supplier.gstin'));
    }
  } else {
    issues.push(issue('V13_SUPPLIER_GSTIN_MISSING', 'block', 'Supplier GSTIN missing', 'supplier.gstin'));
  }
  return { code: 'V13', passed: issues.length === 0, issues };
}

export function V14_buyerIsUs(inv: ScanInvoice, companyGstin: string | undefined): CheckResult {
  const issues: Issue[] = [];
  if (!companyGstin) return { code: 'V14', passed: false, issues };
  if (inv.buyer.gstin.value && inv.buyer.gstin.value !== companyGstin) {
    issues.push(issue('V14_BUYER_NOT_US', 'warn',
      `Buyer GSTIN ${inv.buyer.gstin.value} does not match company GSTIN ${companyGstin}`, 'buyer.gstin'));
  }
  return { code: 'V14', passed: issues.length === 0, issues };
}

export function V15_dateInFy(inv: ScanInvoice, fyStart: string, fyEnd: string): CheckResult {
  const issues: Issue[] = [];
  const d = inv.invoiceDate.value;
  if (!d) return { code: 'V15', passed: false, issues };
  if (d < fyStart || d > fyEnd) {
    issues.push(issue('V15_DATE_OUTSIDE_FY', 'warn', `Invoice date ${d} outside FY ${fyStart}..${fyEnd}`, 'invoiceDate'));
  }
  return { code: 'V15', passed: issues.length === 0, issues };
}

export function V16_dateNotFuture(inv: ScanInvoice, today: string): CheckResult {
  const issues: Issue[] = [];
  const d = inv.invoiceDate.value;
  if (!d) return { code: 'V16', passed: false, issues };
  if (d > today) {
    issues.push(issue('V16_DATE_FUTURE', 'warn', `Invoice date ${d} is after today ${today}`, 'invoiceDate'));
  }
  return { code: 'V16', passed: issues.length === 0, issues };
}

export function V17_dateNotLocked(inv: ScanInvoice, lockedBefore: string | undefined): CheckResult {
  const issues: Issue[] = [];
  if (!lockedBefore) return { code: 'V17', passed: true, issues };
  const d = inv.invoiceDate.value;
  if (!d) return { code: 'V17', passed: false, issues };
  if (d < lockedBefore) {
    issues.push(issue('V17_PERIOD_LOCKED', 'block', `Invoice date ${d} is before locked date ${lockedBefore}`, 'invoiceDate'));
  }
  return { code: 'V17', passed: issues.length === 0, issues };
}

export function V18_invoiceNoPresent(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (!inv.invoiceNo.value) {
    issues.push(issue('V18_INVOICE_NO_MISSING', 'block', 'Invoice number missing', 'invoiceNo'));
  }
  return { code: 'V18', passed: issues.length === 0, issues };
}

export function V21_negativeTotal(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  if (inv.kind === 'tax_invoice' && inv.totals.grandTotal.value !== null && inv.totals.grandTotal.value < 0) {
    issues.push(issue('V21_NEGATIVE_TOTAL', 'block', 'Grand total is negative on a tax invoice', 'grandTotal'));
  }
  return { code: 'V21', passed: issues.length === 0, issues };
}

export function V22_currency(inv: ScanInvoice): CheckResult {
  const issues: Issue[] = [];
  const txt = JSON.stringify(inv.totals).toLowerCase();
  if (/(usd|us\$|dollar|eur|euro|gbp|pound|aed|dirham)/.test(txt)) {
    issues.push(issue('V22_FOREIGN_CURRENCY', 'block', 'Non-INR currency detected near totals'));
  }
  return { code: 'V22', passed: issues.length === 0, issues };
}

export function V23_qrMatch(inv: ScanInvoice, qrTotalPaise: number | null): CheckResult {
  const issues: Issue[] = [];
  if (qrTotalPaise === null || inv.totals.grandTotal.value === null) return { code: 'V23', passed: false, issues };
  if (Math.abs(qrTotalPaise - inv.totals.grandTotal.value) > ONE_PAISE) {
    issues.push(issue('V23_QR_MISMATCH', 'block', `QR total ${qrTotalPaise} != printed grand total ${inv.totals.grandTotal.value}`));
  }
  return { code: 'V23', passed: issues.length === 0, issues };
}

export interface AllChecksInput {
  invoice: ScanInvoice;
  companyGstin?: string;
  fyStart: string;
  fyEnd: string;
  today: string;
  lockedBefore?: string;
  qrTotalPaise?: number | null;
}

export function runAllChecks(input: AllChecksInput): { results: CheckResult[]; issues: Issue[] } {
  const inv = input.invoice;
  const results: CheckResult[] = [
    V01_lineMath(inv),
    V02_lineTax(inv),
    V03_lineTotal(inv),
    V04_sumLinesTaxable(inv),
    V05_sumTax(inv),
    V06_grandTotal(inv),
    V07_roundOffLimit(inv),
    V08_wordsMatch(inv),
    V09_hsnSummary(inv),
    V10_taxType(inv),
    V11_cgstEqSgst(inv),
    V12_rateKnown(inv),
    V13_gstinValid(inv),
    V14_buyerIsUs(inv, input.companyGstin),
    V15_dateInFy(inv, input.fyStart, input.fyEnd),
    V16_dateNotFuture(inv, input.today),
    V17_dateNotLocked(inv, input.lockedBefore),
    V18_invoiceNoPresent(inv),
    V21_negativeTotal(inv),
    V22_currency(inv),
    V23_qrMatch(inv, input.qrTotalPaise ?? null),
  ];
  const issues = results.flatMap(r => r.issues);
  return { results, issues };
}

export function taxModeFromParties(inv: ScanInvoice, supplierState: string | null, placeState: string | null): ReturnType<typeof decideTaxMode> {
  return decideTaxMode(supplierState, placeState, inv.buyer.stateCode.value, {
    supplierStateName: inv.supplier.stateCode.value,
    buyerStateName: inv.buyer.stateCode.value,
  });
}
