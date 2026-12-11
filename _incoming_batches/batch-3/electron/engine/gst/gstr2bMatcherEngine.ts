/**
 * gstr2bMatcherEngine.ts
 * ---------------------------------------------------------------------------
 * 3-pass GSTR-2B â†” Books matcher.
 *
 *  Pass 1 â€” EXACT match:
 *    (supplierGstin, normalizedInvoiceNo, invoiceDate, taxablePaise)
 *
 *  Pass 2 â€” MISMATCH (same invoice, amounts differ within tolerance):
 *    (supplierGstin, normalizedInvoiceNo) with taxable within Â±`mismatchTolerancePaise`.
 *
 *  Pass 3 â€” PROBABLE (fuzzy):
 *    (supplierGstin, normalizedInvoiceNo) with invoiceDate within Â±15 days.
 *
 * Merge-preserving re-upload:
 *   Upsert key = (filingPeriod, docSection, supplierGstin,
 *                 normalizedInvoiceNo, invoiceDate).
 *   Existing rows keep their `actionTaken`, `cnPendingPeriods`,
 *   `declaredReversalPaise`, and `matchBucket` unchanged when the key is
 *   re-uploaded. Never wipes manual decisions.
 *
 * Integer paise only.
 * ---------------------------------------------------------------------------
 */
import type { ParsedGstr2bRecord } from './gstr2bJsonParser';
import type { StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export interface BooksInvoiceRecord {
  voucherId: string;
  supplierGstin: string;
  invoiceNo: string;
  invoiceDate: string;
  taxablePaise: number;
  igstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  cessPaise: number;
  isRcm: boolean;
  isCancelled: boolean;
}

export type MatchBucket =
  | 'matched'
  | 'mismatch'
  | 'probable'
  | 'in_books_only'
  | 'in_2b_only'
  | 'duplicate';

export type ActionTaken =
  | 'accept'
  | 'reject'
  | 'hold'
  | 'reverse'
  | 'reclaim'
  | null;

export interface MatchedRow {
  /** Upsert key components. */
  filingPeriod: string;
  docSection: ParsedGstr2bRecord['docSection'];
  supplierGstin: string;
  normalizedInvoiceNo: string;
  invoiceDate: string;

  /** 2B side â€” present when `matchBucket` is not `in_books_only`. */
  twoB: ParsedGstr2bRecord | null;

  /** Books side â€” present when `matchBucket` is not `in_2b_only`. */
  books: BooksInvoiceRecord | null;

  matchBucket: MatchBucket;

  /** Preserved across re-uploads. */
  actionTaken: ActionTaken;
  cnPendingPeriods: number;
  declaredReversalPaise: number;

  /** Diagnostic fields. */
  taxableDeltaPaise: number;
  daysDelta: number;
  warnings: StatutoryWarning[];
}

export interface MatcherInput {
  twoBRecords: ParsedGstr2bRecord[];
  booksRecords: BooksInvoiceRecord[];
  filingPeriod: string;
  mismatchTolerancePaise?: number;
  /** Existing rows from DB â€” preserves actionTaken / cnPendingPeriods. */
  existingRows?: MatchedRow[];
}

export interface MatcherResult {
  rows: MatchedRow[];
  summary: {
    matchedCount: number;
    mismatchCount: number;
    probableCount: number;
    in2bOnlyCount: number;
    inBooksOnlyCount: number;
    duplicateCount: number;
    itcAtRiskPaise: number;
  };
  warnings: StatutoryWarning[];
}

function normInvoiceNo(s: string): string {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function parseIsoMs(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return 0;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function daysBetween(a: string, b: string): number {
  const am = parseIsoMs(a);
  const bm = parseIsoMs(b);
  if (am === 0 || bm === 0) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.round((am - bm) / 86_400_000));
}

function upsertKey(
  filingPeriod: string,
  docSection: string,
  supplierGstin: string,
  normalizedInvoiceNo: string,
  invoiceDate: string,
): string {
  return `${filingPeriod}::${docSection}::${supplierGstin}::${normalizedInvoiceNo}::${invoiceDate}`;
}

export function matchGstr2bToBooks(input: MatcherInput): MatcherResult {
  const tol = Math.max(0, Math.trunc(input.mismatchTolerancePaise ?? 100)); // â‚¹1 default
  const warnings: StatutoryWarning[] = [];
  const existing = new Map<string, MatchedRow>();
  for (const r of input.existingRows ?? []) {
    existing.set(
      upsertKey(r.filingPeriod, r.docSection, r.supplierGstin, r.normalizedInvoiceNo, r.invoiceDate),
      r,
    );
  }

  const matchedBooks = new Set<string>(); // voucherId
  const matched2b = new Set<number>();    // index into twoBRecords
  const rows: MatchedRow[] = [];

  // -------- Pass 1: exact match --------
  for (let bi = 0; bi < input.booksRecords.length; bi++) {
    const book = input.booksRecords[bi];
    if (book.isCancelled) continue;
    for (let ti = 0; ti < input.twoBRecords.length; ti++) {
      if (matched2b.has(ti)) continue;
      const tb = input.twoBRecords[ti];
      if (normInvoiceNo(book.invoiceNo) !== normInvoiceNo(tb.invoiceNo)) continue;
      if (book.supplierGstin !== tb.gstin) continue;
      if (book.invoiceDate !== tb.invoiceDate) continue;
      if (book.taxablePaise !== tb.taxableValuePaise) continue;
      // Exact match.
      matchedBooks.add(book.voucherId);
      matched2b.add(ti);
      rows.push(buildRow({
        filingPeriod: input.filingPeriod,
        docSection: tb.docSection,
        supplierGstin: tb.gstin,
        normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo),
        invoiceDate: tb.invoiceDate,
        twoB: tb,
        books: book,
        matchBucket: 'matched',
        taxableDeltaPaise: 0,
        daysDelta: 0,
        existing,
      }));
      break;
    }
  }

  // -------- Pass 2: mismatch (same invoice, amounts differ) --------
  for (const book of input.booksRecords) {
    if (book.isCancelled || matchedBooks.has(book.voucherId)) continue;
    for (let ti = 0; ti < input.twoBRecords.length; ti++) {
      if (matched2b.has(ti)) continue;
      const tb = input.twoBRecords[ti];
      if (normInvoiceNo(book.invoiceNo) !== normInvoiceNo(tb.invoiceNo)) continue;
      if (book.supplierGstin !== tb.gstin) continue;
      const delta = Math.abs(book.taxablePaise - tb.taxableValuePaise);
      if (delta > tol) continue;
      matchedBooks.add(book.voucherId);
      matched2b.add(ti);
      rows.push(buildRow({
        filingPeriod: input.filingPeriod,
        docSection: tb.docSection,
        supplierGstin: tb.gstin,
        normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo),
        invoiceDate: tb.invoiceDate,
        twoB: tb,
        books: book,
        matchBucket: 'mismatch',
        taxableDeltaPaise: book.taxablePaise - tb.taxableValuePaise,
        daysDelta: daysBetween(book.invoiceDate, tb.invoiceDate),
        existing,
      }));
      break;
    }
  }

  // -------- Pass 3: probable (Â±15 days fuzzy) --------
  for (const book of input.booksRecords) {
    if (book.isCancelled || matchedBooks.has(book.voucherId)) continue;
    let bestIdx = -1;
    let bestDelta = Number.POSITIVE_INFINITY;
    for (let ti = 0; ti < input.twoBRecords.length; ti++) {
      if (matched2b.has(ti)) continue;
      const tb = input.twoBRecords[ti];
      if (normInvoiceNo(book.invoiceNo) !== normInvoiceNo(tb.invoiceNo)) continue;
      if (book.supplierGstin !== tb.gstin) continue;
      const d = daysBetween(book.invoiceDate, tb.invoiceDate);
      if (d > 15) continue;
      if (d < bestDelta) {
        bestDelta = d;
        bestIdx = ti;
      }
    }
    if (bestIdx !== -1) {
      const tb = input.twoBRecords[bestIdx];
      matchedBooks.add(book.voucherId);
      matched2b.add(bestIdx);
      warnings.push({
        code: 'PROBABLE_MATCH',
        severity: 'info',
        title: 'Probable 2B match',
        message: `Invoice ${book.invoiceNo} matched with ${bestDelta} day(s) date drift. Confirm before accepting ITC.`,
        citation: 'Rule 36(4)',
      });
      rows.push(buildRow({
        filingPeriod: input.filingPeriod,
        docSection: tb.docSection,
        supplierGstin: tb.gstin,
        normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo),
        invoiceDate: tb.invoiceDate,
        twoB: tb,
        books: book,
        matchBucket: 'probable',
        taxableDeltaPaise: book.taxablePaise - tb.taxableValuePaise,
        daysDelta: bestDelta,
        existing,
      }));
    }
  }

  // -------- Bucket: in_books_only --------
  for (const book of input.booksRecords) {
    if (book.isCancelled || matchedBooks.has(book.voucherId)) continue;
    if (book.isRcm) continue; // RCM bypasses 2B per Rule 36(4) proviso
    rows.push(buildRow({
      filingPeriod: input.filingPeriod,
      docSection: 'B2B',
      supplierGstin: book.supplierGstin,
      normalizedInvoiceNo: normInvoiceNo(book.invoiceNo),
      invoiceDate: book.invoiceDate,
      twoB: null,
      books: book,
      matchBucket: 'in_books_only',
      taxableDeltaPaise: 0,
      daysDelta: 0,
      existing,
    }));
  }

  // -------- Bucket: in_2b_only --------
  for (let ti = 0; ti < input.twoBRecords.length; ti++) {
    if (matched2b.has(ti)) continue;
    const tb = input.twoBRecords[ti];
    rows.push(buildRow({
      filingPeriod: input.filingPeriod,
      docSection: tb.docSection,
      supplierGstin: tb.gstin,
      normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo),
      invoiceDate: tb.invoiceDate,
      twoB: tb,
      books: null,
      matchBucket: 'in_2b_only',
      taxableDeltaPaise: 0,
      daysDelta: 0,
      existing,
    }));
  }

  // -------- Summary --------
  const summary = {
    matchedCount: rows.filter((r) => r.matchBucket === 'matched').length,
    mismatchCount: rows.filter((r) => r.matchBucket === 'mismatch').length,
    probableCount: rows.filter((r) => r.matchBucket === 'probable').length,
    in2bOnlyCount: rows.filter((r) => r.matchBucket === 'in_2b_only').length,
    inBooksOnlyCount: rows.filter((r) => r.matchBucket === 'in_books_only').length,
    duplicateCount: rows.filter((r) => r.matchBucket === 'duplicate').length,
    itcAtRiskPaise: rows.reduce((s, r) => {
      if (r.matchBucket === 'in_2b_only') {
        return s + (r.twoB?.igstPaise ?? 0) + (r.twoB?.cgstPaise ?? 0) + (r.twoB?.sgstPaise ?? 0) + (r.twoB?.cessPaise ?? 0);
      }
      if (r.matchBucket === 'mismatch' || r.matchBucket === 'probable') {
        // ITC at risk = smaller of the two sides per head.
        const b = r.books ? r.books.igstPaise + r.books.cgstPaise + r.books.sgstPaise + r.books.cessPaise : 0;
        const t = r.twoB ? r.twoB.igstPaise + r.twoB.cgstPaise + r.twoB.sgstPaise + r.twoB.cessPaise : 0;
        return s + Math.abs(b - t);
      }
      return s;
    }, 0),
  };

  return { rows, summary, warnings };
}

interface BuildRowArgs {
  filingPeriod: string;
  docSection: ParsedGstr2bRecord['docSection'];
  supplierGstin: string;
  normalizedInvoiceNo: string;
  invoiceDate: string;
  twoB: ParsedGstr2bRecord | null;
  books: BooksInvoiceRecord | null;
  matchBucket: MatchBucket;
  taxableDeltaPaise: number;
  daysDelta: number;
  existing: Map<string, MatchedRow>;
}

function buildRow(a: BuildRowArgs): MatchedRow {
  const key = upsertKey(a.filingPeriod, a.docSection, a.supplierGstin, a.normalizedInvoiceNo, a.invoiceDate);
  const prev = a.existing.get(key);
  return {
    filingPeriod: a.filingPeriod,
    docSection: a.docSection,
    supplierGstin: a.supplierGstin,
    normalizedInvoiceNo: a.normalizedInvoiceNo,
    invoiceDate: a.invoiceDate,
    twoB: a.twoB,
    books: a.books,
    matchBucket: a.matchBucket,
    actionTaken: prev?.actionTaken ?? null,
    cnPendingPeriods: prev?.cnPendingPeriods ?? 0,
    declaredReversalPaise: prev?.declaredReversalPaise ?? 0,
    taxableDeltaPaise: a.taxableDeltaPaise,
    daysDelta: a.daysDelta,
    warnings: [],
  };
}

/**
 * IMS credit-note pending incrementer. Called once per filing period after
 * the period's 3B has been filed. Returns a new row with `cnPendingPeriods`
 * incremented, and a warning when the CN is deemed accepted (>= 1 period).
 */
export function advanceImsCnPending(row: MatchedRow): MatchedRow {
  if (row.matchBucket !== 'matched') return row;
  if (row.twoB?.invoiceType !== 'CR' && row.twoB?.invoiceType !== 'DR') return row;
  const next = Math.min(row.cnPendingPeriods + 1, 99);
  const warnings: StatutoryWarning[] = [...row.warnings];
  if (next >= 1) {
    warnings.push({
      code: 'IMS_CN_DEEMED_ACCEPTED',
      severity: 'warning',
      title: 'IMS Credit Note deemed accepted',
      message:
        'Credit Note has been pending for 1 tax period. Under IMS Advisory 631 (Oct 2025), it is deemed accepted.',
      citation: 'IMS Advisory 631 (Oct 2025)',
    });
  }
  return { ...row, cnPendingPeriods: next, warnings };
}
