// src/classify/copies.ts
// S4 / A9: Original, Duplicate and Triplicate copies of one invoice in one PDF count as ONE invoice.
// A later copy is removed only when the invoice number AND the total (or, when no total is readable, every number) match.
// Same number with different totals: keep both and raise the block issue COPY_MISMATCH.
import type { Issue, OcrPage } from '../core/types.ts';
import { findGrandTotalText, findInvoiceNo, normWords, numberFingerprint, pageLines } from './pageText.ts';
import type { PageLine } from './pageText.ts';

export interface RemovedCopy { page: number; duplicateOf: number; caption: string }
export interface CopiesResult { keptPages: number[]; removed: RemovedCopy[]; issues: Issue[]; captions: (string | null)[] }

const CAPTIONS: { key: string; phrase: string[] }[] = [
  { key: 'original', phrase: ['original', 'for', 'recipient'] }, { key: 'original', phrase: ['original', 'for', 'buyer'] },
  { key: 'original', phrase: ['original', 'for', 'consignee'] }, { key: 'original', phrase: ['original', 'copy'] },
  { key: 'duplicate', phrase: ['duplicate', 'for', 'transporter'] }, { key: 'duplicate', phrase: ['duplicate', 'for', 'supplier'] },
  { key: 'duplicate', phrase: ['duplicate', 'copy'] }, { key: 'triplicate', phrase: ['triplicate', 'for', 'supplier'] },
  { key: 'triplicate', phrase: ['triplicate', 'for', 'assessee'] }, { key: 'triplicate', phrase: ['triplicate', 'copy'] },
  { key: 'customer', phrase: ['customer', 'copy'] }, { key: 'office', phrase: ['office', 'copy'] },
  { key: 'supplier', phrase: ['supplier', 'copy'] }, { key: 'transporter', phrase: ['transporter', 'copy'] },
  { key: 'accounts', phrase: ['accounts', 'copy'] }, { key: 'extra', phrase: ['extra', 'copy'] },
];
function inText(toks: string[], ph: string[]): boolean {
  for (let i = 0; i + ph.length <= toks.length; i++) { let ok = true; for (let k = 0; ok && k < ph.length; k++) if (toks[i + k] !== ph[k]) ok = false; if (ok) return true; }
  return false;
}
/** The copy caption printed on a page ('original', 'duplicate', 'customer'...), or null. Looks at every line, big watermark words included. */
export function copyCaption(lines: PageLine[]): string | null {
  for (const l of lines) {
    const toks = normWords(l.text);
    for (const c of CAPTIONS) if (inText(toks, c.phrase)) return c.key;
  }
  return null;
}
interface Sig { no: string | null; total: string | null; fp: string }
function sigOf(lines: PageLine[]): Sig { return { no: findInvoiceNo(lines), total: findGrandTotalText(lines), fp: numberFingerprint(lines) }; }
function sameSig(a: Sig, b: Sig): boolean {
  if (a.no !== null && b.no !== null && a.no !== b.no) return false;
  if (a.total !== null && b.total !== null) return a.total === b.total && (a.no === b.no || a.no === null || b.no === null);
  return a.fp === b.fp && a.fp !== '';
}
const differentInvoices = (a: Sig, b: Sig): boolean => a.no !== null && b.no !== null && a.no !== b.no;

export function detectCopies(pages: OcrPage[]): CopiesResult {
  const all = pages.map((p) => pageLines(p, false));
  const lines = pages.map((p) => pageLines(p, true));
  const captions = all.map((l) => copyCaption(l));
  const kept: number[] = []; const removed: RemovedCopy[] = []; const issues: Issue[] = [];
  if (!captions.some((c) => c !== null)) return { keptPages: pages.map((_, i) => i), removed, issues, captions };
  // runs of pages with one caption (a page without a caption stays in the run before it)
  interface Run { key: string | null; pages: number[] }
  const runs: Run[] = [];
  captions.forEach((c, i) => {
    const last = runs[runs.length - 1];
    if (last && (c === null || c === last.key)) last.pages.push(i);
    else if (!last && c === null) runs.push({ key: null, pages: [i] });
    else if (last && last.key === null && c !== null && runs.length === 1) { last.key = c; last.pages.push(i); }
    else runs.push({ key: c, pages: [i] });
  });
  // groups of runs = one invoice printed several times. A caption seen twice in a group starts a new group.
  const groups: Run[][] = [];
  for (const r of runs) {
    const g = groups[groups.length - 1];
    if (g && r.key !== null && !g.some((x) => x.key === r.key)) {
      const a = sigOf(lines[g[0]!.pages[g[0]!.pages.length - 1]!]!);
      const b = sigOf(lines[r.pages[r.pages.length - 1]!]!);
      if (differentInvoices(a, b)) groups.push([r]); else g.push(r);
    } else groups.push([r]);
  }
  for (const g of groups) {
    const first = g[0]!;
    kept.push(...first.pages);
    for (const r of g.slice(1)) {
      let allSame = r.pages.length === first.pages.length;
      let mismatch = false;
      if (allSame) for (let k = 0; k < r.pages.length; k++) {
        const a = sigOf(lines[first.pages[k]!]!); const b = sigOf(lines[r.pages[k]!]!);
        if (!sameSig(a, b)) { allSame = false; if (a.no !== null && a.no === b.no) mismatch = true; }
      }
      else mismatch = sigOf(lines[first.pages[0]!]!).no !== null && sigOf(lines[first.pages[0]!]!).no === sigOf(lines[r.pages[0]!]!).no;
      if (allSame) r.pages.forEach((p, k) => removed.push({ page: p, duplicateOf: first.pages[k]!, caption: r.key ?? '' }));
      else {
        kept.push(...r.pages);
        if (mismatch) issues.push({ code: 'COPY_MISMATCH', severity: 'block', field: 'copies',
          message: `Pages ${r.pages.map((p) => p + 1).join(', ')} carry the same invoice number as page ${first.pages[0]! + 1} but different amounts. Check which copy is right.`,
          fix: 'Open both pages and keep only the correct one.' });
      }
    }
  }
  kept.sort((a, b) => a - b);
  return { keptPages: kept, removed, issues, captions };
}
