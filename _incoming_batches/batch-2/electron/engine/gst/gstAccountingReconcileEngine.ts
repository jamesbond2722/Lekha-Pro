/**
 * gstAccountingReconcileEngine.ts
 * ---------------------------------------------------------------------------
 * Pure Booksâ†”GST tie-out engine. Compares:
 *   Books Sales            vs GSTR-1 outward vs GSTR-3B 3.1(a)+(b)+(c)+(e)
 *   Books Output GST       vs GSTR-1 tax      vs GSTR-3B 3.1 tax
 *   Books Purchases        vs GSTR-3B 3.1(d) inward (RCM)
 *   Books Input GST        vs GSTR-3B Table 4(C) net ITC
 *
 * Emits:
 *  - Rule 88C (DRC-01B) breach flag when books output GST differs from
 *    GSTR-1/3B by more than tolerance.
 *  - Rule 88D (DRC-01C) breach flag when books input GST differs from
 *    GSTR-3B Table 4(C) by more than tolerance.
 *  - "Tables 3.1/3.2 hard-locked â€” file GSTR-1A before 3B" warning when
 *    GSTR-1 and GSTR-3B for the SAME period disagree (post-Jul-2025 rule).
 *
 * Integer paise only. Tolerance default is 0 (exact) but callers can widen it.
 * ---------------------------------------------------------------------------
 */
import type { StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export interface BooksAggregate {
  salesTaxablePaise: number;
  outputIgstPaise: number;
  outputCgstPaise: number;
  outputSgstPaise: number;
  outputCessPaise: number;
  purchasesTaxablePaise: number;
  rcmInwardPaise: number;
  inputIgstPaise: number;
  inputCgstPaise: number;
  inputSgstPaise: number;
  inputCessPaise: number;
}

export interface Gstr1Aggregate {
  taxablePaise: number;
  igstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  cessPaise: number;
}

export interface Gstr3bAggregate {
  /** 3.1(a)+(b)+(c)+(e) taxable. */
  outwardTaxablePaise: number;
  /** 3.1(a)+(b)+(c)+(e) tax per head. */
  outwardIgstPaise: number;
  outwardCgstPaise: number;
  outwardSgstPaise: number;
  outwardCessPaise: number;
  /** 3.1(d) inward RCM taxable. */
  rcmInwardTaxablePaise: number;
  /** Table 4(C) net ITC available (after 4(B)(1) and 4(B)(2)). */
  netItcIgstPaise: number;
  netItcCgstPaise: number;
  netItcSgstPaise: number;
  netItcCessPaise: number;
}

export interface ReconcileInputs {
  period: string; // e.g. "032026"
  books: BooksAggregate;
  gstr1: Gstr1Aggregate;
  gstr3b: Gstr3bAggregate;
  /** Tolerance in paise (default 0 = exact). */
  tolerancePaise?: number;
  /** ISO date of GSTR-1 filing for this period, if known. */
  gstr1FiledOn?: string;
  /** ISO date of GSTR-3B filing for this period, if known. */
  gstr3bFiledOn?: string;
}

export interface TieOutRow {
  label: string;
  booksPaise: number;
  gstrValuePaise: number;
  variancePaise: number;
  /** True when |variance| > tolerance. */
  breached: boolean;
}

export interface ReconcileResult {
  sales: TieOutRow;
  outputGst: TieOutRow;
  inwardRcm: TieOutRow;
  inputGst: TieOutRow;
  rule88cBreach: boolean;
  rule88dBreach: boolean;
  /** True when GSTR-1 and GSTR-3B disagree for this same period. */
  gstr1Vs3bHardLockBreach: boolean;
  warnings: StatutoryWarning[];
}

function delta(a: number, b: number): number {
  return a - b;
}

function makeRow(label: string, books: number, gst: number, tolerance: number): TieOutRow {
  const variance = delta(books, gst);
  return {
    label,
    booksPaise: books,
    gstrValuePaise: gst,
    variancePaise: variance,
    breached: Math.abs(variance) > tolerance,
  };
}

export function reconcileBooksAndGst(input: ReconcileInputs): ReconcileResult {
  const tol = Math.max(0, Math.trunc(input.tolerancePaise ?? 0));
  const warnings: StatutoryWarning[] = [];

  // Books output GST = sum of output Igst+Cgst+Sgst+Cess.
  const booksOutputGst =
    input.books.outputIgstPaise + input.books.outputCgstPaise +
    input.books.outputSgstPaise + input.books.outputCessPaise;

  const gstr1TaxTotal =
    input.gstr1.igstPaise + input.gstr1.cgstPaise +
    input.gstr1.sgstPaise + input.gstr1.cessPaise;

  const gstr3bOutwardTax =
    input.gstr3b.outwardIgstPaise + input.gstr3b.outwardCgstPaise +
    input.gstr3b.outwardSgstPaise + input.gstr3b.outwardCessPaise;

  const booksInputGst =
    input.books.inputIgstPaise + input.books.inputCgstPaise +
    input.books.inputSgstPaise + input.books.inputCessPaise;

  const gstr3bNetItc =
    input.gstr3b.netItcIgstPaise + input.gstr3b.netItcCgstPaise +
    input.gstr3b.netItcSgstPaise + input.gstr3b.netItcCessPaise;

  // --- Row 1: Books Sales vs GSTR-1 taxable
  const sales = makeRow(
    'Books Sales vs GSTR-1 taxable',
    input.books.salesTaxablePaise,
    input.gstr1.taxablePaise,
    tol,
  );

  // --- Row 2: Books Output GST vs GSTR-3B outward tax
  const outputGst = makeRow(
    'Books Output GST vs GSTR-3B 3.1 tax',
    booksOutputGst,
    gstr3bOutwardTax,
    tol,
  );

  // --- Row 3: Books RCM inward vs GSTR-3B 3.1(d)
  const inwardRcm = makeRow(
    'Books RCM inward vs GSTR-3B 3.1(d)',
    input.books.rcmInwardPaise,
    input.gstr3b.rcmInwardTaxablePaise,
    tol,
  );

  // --- Row 4: Books Input GST vs GSTR-3B Table 4(C)
  const inputGst = makeRow(
    'Books Input GST vs GSTR-3B Table 4(C)',
    booksInputGst,
    gstr3bNetItc,
    tol,
  );

  // --- Rule 88C / 88D breach flags
  const rule88cBreach = outputGst.breached || sales.breached;
  const rule88dBreach = inputGst.breached;

  if (rule88cBreach) {
    warnings.push({
      code: 'RULE_88C_DRC_01B',
      severity: 'danger',
      title: 'Rule 88C (DRC-01B) â€” output tax mismatch',
      message: `Books output GST differs from GSTR-3B by ${outputGst.variancePaise} paise. Respond to DRC-01B before next filing.`,
      citation: 'Rule 88C CGST Rules',
      amountPaise: outputGst.variancePaise,
    });
  }
  if (rule88dBreach) {
    warnings.push({
      code: 'RULE_88D_DRC_01C',
      severity: 'danger',
      title: 'Rule 88D (DRC-01C) â€” ITC mismatch',
      message: `Books Input GST differs from GSTR-3B 4(C) by ${inputGst.variancePaise} paise. Respond to DRC-01C within 7 days.`,
      citation: 'Rule 88D CGST Rules',
      amountPaise: inputGst.variancePaise,
    });
  }

  // --- GSTR-1 vs GSTR-3B hard-lock check (Jul-2025+ rule)
  const gstr1Vs3bDelta = delta(gstr1TaxTotal, gstr3bOutwardTax);
  const gstr1Vs3bHardLockBreach = Math.abs(gstr1Vs3bDelta) > tol;
  if (gstr1Vs3bHardLockBreach) {
    warnings.push({
      code: 'GSTR1_VS_3B_HARDLOCK',
      severity: 'danger',
      title: 'GSTR-1 and GSTR-3B disagree',
      message:
        'Tables 3.1 / 3.2 of GSTR-3B are hard-locked from GSTR-1 for this period. File GSTR-1A before GSTR-3B; you cannot edit 3B directly.',
      citation: 'GSTR-3B hard-lock (Jul-2025+) / GSTR-1A',
      amountPaise: gstr1Vs3bDelta,
    });
  }

  // --- RCM 100% cash informational note (Circular 211/05/2024)
  if (input.gstr3b.rcmInwardTaxablePaise > 0) {
    warnings.push({
      code: 'RCM_100_CASH',
      severity: 'info',
      title: 'RCM liability is 100% cash',
      message:
        'GSTR-3B 3.1(d) RCM liability must be paid 100% in cash; only the ITC leg may be set off via 4(A)(3).',
      citation: 'Circular 211/05/2024-GST',
    });
  }

  // --- URP-RCM 30-day self-invoice (Rule 47A) informational
  //     Populated by callers that track URP-RCM purchase dates; we surface
  //     the note only when the caller knows there is URP-RCM without a date.
  //     (Kept neutral here so the engine stays pure.)
  return {
    sales,
    outputGst,
    inwardRcm,
    inputGst,
    rule88cBreach,
    rule88dBreach,
    gstr1Vs3bHardLockBreach,
    warnings,
  };
}
