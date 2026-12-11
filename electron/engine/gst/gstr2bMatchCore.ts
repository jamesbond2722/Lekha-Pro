/**
 * gstr2bMatchCore.ts
 * ---------------------------------------------------------------------------
 * Split from gstr2bMatcherEngine.ts (Batch 3). Core 3-pass matcher:
 * exact → mismatch → probable. No IMS merge logic here.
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

export type MatchBucket = 'matched' | 'mismatch' | 'probable' | 'in_books_only' | 'in_2b_only' | 'duplicate';
export type ActionTaken = 'accept' | 'reject' | 'hold' | 'reverse' | 'reclaim' | null;

export interface MatchedRow {
  filingPeriod: string;
  docSection: ParsedGstr2bRecord['docSection'];
  supplierGstin: string;
  normalizedInvoiceNo: string;
  invoiceDate: string;
  twoB: ParsedGstr2bRecord | null;
  books: BooksInvoiceRecord | null;
  matchBucket: MatchBucket;
  actionTaken: ActionTaken;
  cnPendingPeriods: number;
  declaredReversalPaise: number;
  taxableDeltaPaise: number;
  daysDelta: number;
  warnings: StatutoryWarning[];
}

export interface MatcherInput {
  twoBRecords: ParsedGstr2bRecord[];
  booksRecords: BooksInvoiceRecord[];
  filingPeriod: string;
  mismatchTolerancePaise?: number;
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

export function normInvoiceNo(s: string): string {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function parseIsoMs(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return 0;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function daysBetween(a: string, b: string): number {
  const am = parseIsoMs(a);
  const bm = parseIsoMs(b);
  if (am === 0 || bm === 0) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.round((am - bm) / 86_400_000));
}

export function upsertKey(filingPeriod: string, docSection: string, supplierGstin: string, normalizedInvoiceNo: string, invoiceDate: string): string {
  return `${filingPeriod}::${docSection}::${supplierGstin}::${normalizedInvoiceNo}::${invoiceDate}`;
}

export function buildRow(a: {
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
}): MatchedRow {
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

export function matchPasses(input: MatcherInput): { rows: MatchedRow[]; warnings: StatutoryWarning[] } {
  const tol = Math.max(0, Math.trunc(input.mismatchTolerancePaise ?? 100));
  const warnings: StatutoryWarning[] = [];
  const existing = new Map<string, MatchedRow>();
  for (const r of input.existingRows ?? []) {
    existing.set(upsertKey(r.filingPeriod, r.docSection, r.supplierGstin, r.normalizedInvoiceNo, r.invoiceDate), r);
  }
  const matchedBooks = new Set<string>();
  const matched2b = new Set<number>();
  const rows: MatchedRow[] = [];

  // Pass 1: exact
  for (const book of input.booksRecords) {
    if (book.isCancelled) continue;
    for (let ti = 0; ti < input.twoBRecords.length; ti++) {
      if (matched2b.has(ti)) continue;
      const tb = input.twoBRecords[ti];
      if (normInvoiceNo(book.invoiceNo) !== normInvoiceNo(tb.invoiceNo)) continue;
      if (book.supplierGstin !== tb.gstin) continue;
      if (book.invoiceDate !== tb.invoiceDate) continue;
      if (book.taxablePaise !== tb.taxableValuePaise) continue;
      matchedBooks.add(book.voucherId); matched2b.add(ti);
      rows.push(buildRow({ filingPeriod: input.filingPeriod, docSection: tb.docSection, supplierGstin: tb.gstin, normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo), invoiceDate: tb.invoiceDate, twoB: tb, books: book, matchBucket: 'matched', taxableDeltaPaise: 0, daysDelta: 0, existing }));
      break;
    }
  }
  // Pass 2: mismatch
  for (const book of input.booksRecords) {
    if (book.isCancelled || matchedBooks.has(book.voucherId)) continue;
    for (let ti = 0; ti < input.twoBRecords.length; ti++) {
      if (matched2b.has(ti)) continue;
      const tb = input.twoBRecords[ti];
      if (normInvoiceNo(book.invoiceNo) !== normInvoiceNo(tb.invoiceNo)) continue;
      if (book.supplierGstin !== tb.gstin) continue;
      if (book.invoiceDate !== tb.invoiceDate) continue;
      const delta = Math.abs(book.taxablePaise - tb.taxableValuePaise);
      if (delta > tol) continue;
      matchedBooks.add(book.voucherId); matched2b.add(ti);
      rows.push(buildRow({ filingPeriod: input.filingPeriod, docSection: tb.docSection, supplierGstin: tb.gstin, normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo), invoiceDate: tb.invoiceDate, twoB: tb, books: book, matchBucket: 'mismatch', taxableDeltaPaise: book.taxablePaise - tb.taxableValuePaise, daysDelta: daysBetween(book.invoiceDate, tb.invoiceDate), existing }));
      break;
    }
  }
  // Pass 3: probable (±15 days)
  for (const book of input.booksRecords) {
    if (book.isCancelled || matchedBooks.has(book.voucherId)) continue;
    let bestIdx = -1; let bestDelta = Number.POSITIVE_INFINITY;
    for (let ti = 0; ti < input.twoBRecords.length; ti++) {
      if (matched2b.has(ti)) continue;
      const tb = input.twoBRecords[ti];
      if (normInvoiceNo(book.invoiceNo) !== normInvoiceNo(tb.invoiceNo)) continue;
      if (book.supplierGstin !== tb.gstin) continue;
      const d = daysBetween(book.invoiceDate, tb.invoiceDate);
      if (d > 15) continue;
      if (d < bestDelta) { bestDelta = d; bestIdx = ti; }
    }
    if (bestIdx !== -1) {
      const tb = input.twoBRecords[bestIdx];
      matchedBooks.add(book.voucherId); matched2b.add(bestIdx);
      warnings.push({ code: 'PROBABLE_MATCH', severity: 'info', title: 'Probable 2B match', message: `Invoice ${book.invoiceNo} matched with ${bestDelta} day(s) date drift.`, citation: 'Rule 36(4)' });
      rows.push(buildRow({ filingPeriod: input.filingPeriod, docSection: tb.docSection, supplierGstin: tb.gstin, normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo), invoiceDate: tb.invoiceDate, twoB: tb, books: book, matchBucket: 'probable', taxableDeltaPaise: book.taxablePaise - tb.taxableValuePaise, daysDelta: bestDelta, existing }));
    }
  }
  // in_books_only (RCM bypasses)
  for (const book of input.booksRecords) {
    if (book.isCancelled || matchedBooks.has(book.voucherId)) continue;
    if (book.isRcm) continue;
    rows.push(buildRow({ filingPeriod: input.filingPeriod, docSection: 'B2B', supplierGstin: book.supplierGstin, normalizedInvoiceNo: normInvoiceNo(book.invoiceNo), invoiceDate: book.invoiceDate, twoB: null, books: book, matchBucket: 'in_books_only', taxableDeltaPaise: 0, daysDelta: 0, existing }));
  }
  // in_2b_only
  for (let ti = 0; ti < input.twoBRecords.length; ti++) {
    if (matched2b.has(ti)) continue;
    const tb = input.twoBRecords[ti];
    rows.push(buildRow({ filingPeriod: input.filingPeriod, docSection: tb.docSection, supplierGstin: tb.gstin, normalizedInvoiceNo: normInvoiceNo(tb.invoiceNo), invoiceDate: tb.invoiceDate, twoB: tb, books: null, matchBucket: 'in_2b_only', taxableDeltaPaise: 0, daysDelta: 0, existing }));
  }
  return { rows, warnings };
}

export function summarize(rows: MatchedRow[]): MatcherResult['summary'] {
  let itcAtRiskPaise = 0;
  for (const r of rows) {
    if (r.matchBucket === 'in_2b_only' && r.twoB) itcAtRiskPaise += r.twoB.igstPaise + r.twoB.cgstPaise + r.twoB.sgstPaise + r.twoB.cessPaise;
    if (r.matchBucket === 'mismatch' || r.matchBucket === 'probable') {
      const b = r.books ? r.books.igstPaise + r.books.cgstPaise + r.books.sgstPaise + r.books.cessPaise : 0;
      const t = r.twoB ? r.twoB.igstPaise + r.twoB.cgstPaise + r.twoB.sgstPaise + r.twoB.cessPaise : 0;
      itcAtRiskPaise += Math.abs(b - t);
    }
  }
  return {
    matchedCount: rows.filter((r) => r.matchBucket === 'matched').length,
    mismatchCount: rows.filter((r) => r.matchBucket === 'mismatch').length,
    probableCount: rows.filter((r) => r.matchBucket === 'probable').length,
    in2bOnlyCount: rows.filter((r) => r.matchBucket === 'in_2b_only').length,
    inBooksOnlyCount: rows.filter((r) => r.matchBucket === 'in_books_only').length,
    duplicateCount: rows.filter((r) => r.matchBucket === 'duplicate').length,
    itcAtRiskPaise,
  };
}