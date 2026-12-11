// src/classify/index.ts
export * from './kind.ts';
export * from './split.ts';
export * from './copies.ts';
export * from './direction.ts';
export { findInvoiceNo, findGrandTotalText, gstinsOnPage, pageLines } from './pageText.ts';
import type { Issue, OcrPage } from '../core/types.ts';
import { detectCopies } from './copies.ts';
import { splitIntoInvoices } from './split.ts';
import type { SplitResult } from './split.ts';

export interface ClassifiedDocument extends SplitResult { removedCopies: { page: number; duplicateOf: number; caption: string }[]; allIssues: Issue[] }
/** The S4 pipeline: remove duplicate copies, then split the rest into invoices. All page numbers are positions in the ORIGINAL page list. */
export function classifyPages(pages: OcrPage[]): ClassifiedDocument {
  const c = detectCopies(pages);
  const kept = c.keptPages.map((i) => pages[i]!);
  const s = splitIntoInvoices(kept);
  const map = (p: number): number => c.keptPages[p]!;
  const segments = s.segments.map((g) => ({ ...g, pages: g.pages.map(map), start: map(g.start), end: map(g.end) }));
  const ignored = s.ignored.map((x) => ({ page: map(x.page), reason: x.reason }));
  const infos = s.infos.map((i) => ({ ...i, pos: map(i.pos) }));
  const copyIgnored = c.removed.map((r) => ({ page: r.page, reason: `${r.caption || 'extra'} copy of page ${r.duplicateOf + 1}` }));
  const all = [...ignored, ...copyIgnored].sort((a, b) => a.page - b.page);
  return { segments, ignored: all, issues: [...c.issues, ...s.issues], infos, removedCopies: c.removed, allIssues: [...c.issues, ...s.issues] };
}
