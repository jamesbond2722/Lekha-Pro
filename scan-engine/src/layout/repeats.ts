// src/layout/repeats.ts
// Finds headers and footers that repeat on several pages (F13) so the table reader can skip them.
// Safety: a line with a decimal amount, or a line inside the item table body, is NEVER marked.
import type { OcrPage } from '../core/types.ts';
import { layoutLines, type Line } from './lines.ts';
import { segmentPage } from './zones.ts';
import { headerGroups } from './zoneAnchors.ts';

export interface RepeatedBlock {
  text: string; pages: number[];          // page indexes where it was found
  position: 'top' | 'bottom' | 'tableHeader';
  y: number;
}
export interface RepeatsPerPage { page: number; wordIndex: number[]; lineIndex: number[] }
export interface RepeatsResult { blocks: RepeatedBlock[]; perPage: RepeatsPerPage[]; looksLikeCopies: boolean }

const DECIMAL_AMOUNT = /^[^0-9]*[0-9][0-9,]*\.[0-9]{2}$/;
const key = (L: Line): string => {
  let t = L.text.toLowerCase().replace(/\s+/g, ' ').trim();
  if (/\bpage\b|[0-9]+ of [0-9]+/.test(t)) t = t.replace(/[0-9]+/g, '#');   // 'Page 2 of 3' repeats; invoice numbers do not change
  return t;
};

/** Copies (Original / Duplicate / Triplicate): the item rows of two pages are word for word the same. A continued bill never repeats its rows. */
function sameBodyOnTwoPages(infos: { lines: Line[]; z: { itemTable: { firstRow: number; lineEnd: number } | null } }[]): boolean {
  const seen = new Set<string>();
  for (const inf of infos) {
    const t = inf.z.itemTable;
    if (!t || t.lineEnd <= t.firstRow) continue;
    const sig = inf.lines.slice(t.firstRow, t.lineEnd).map((L) => L.text).join('|');
    if (sig.length < 8) continue;
    if (seen.has(sig)) return true;
    seen.add(sig);
  }
  return false;
}

export function findRepeatedBlocks(pages: OcrPage[]): RepeatsResult {
  const empty: RepeatsResult = { blocks: [], perPage: pages.map((p) => ({ page: p.index, wordIndex: [], lineIndex: [] })), looksLikeCopies: false };
  if (pages.length < 2) return empty;
  const infos = pages.map((p) => {
    const { lines } = layoutLines(p);
    const z = segmentPage(p, { lines });
    const body = z.itemTable ? [z.itemTable.firstRow, z.itemTable.lineEnd] : [-1, -1];
    const cand = lines.filter((L) => {
      if (L.index >= body[0]! && L.index < body[1]!) return false;
      if (L.words.some((w) => DECIMAL_AMOUNT.test(w.text))) return false;
      return true;
    });
    return { p, lines, z, cand };
  });
  type Hit = { k: string; ys: number[]; pages: Set<number>; pos: RepeatedBlock['position'] };
  const hits = new Map<string, Hit>();
  const minPages = pages.length <= 3 ? 2 : Math.ceil(pages.length / 2);
  for (const inf of infos) {
    for (const L of inf.cand) {
      const rel = L.y / Math.max(1, inf.p.height);
      const isTH = inf.z.itemTable && L.index >= inf.z.itemTable.headerStart && L.index <= inf.z.itemTable.headerEnd && inf.z.itemTable.headerStart >= 0;
      const pos: RepeatedBlock['position'] | null = isTH ? 'tableHeader' : rel < 0.3 ? 'top' : rel > 0.72 ? 'bottom' : null;
      if (!pos) continue;
      if (!isTH && headerGroups(L.text).size >= 3) continue;
      const k = key(L) + '|' + pos + '|' + Math.round(rel * 40);        // same place on the page (2.5% steps)
      const h = hits.get(k) ?? { k: key(L), ys: [], pages: new Set<number>(), pos };
      h.ys.push(L.y); h.pages.add(inf.p.index); hits.set(k, h);
    }
  }
  const good = [...hits.entries()].filter(([, h]) => h.pages.size >= minPages);
  const goodKeys = new Set(good.map(([k]) => k));
  const perPage: RepeatsPerPage[] = [];
  let maxShare = 0;
  for (const inf of infos) {
    const wi: number[] = [], li: number[] = [];
    for (const L of inf.cand) {
      const rel = L.y / Math.max(1, inf.p.height);
      const th = inf.z.itemTable && inf.z.itemTable.headerStart >= 0 && L.index >= inf.z.itemTable.headerStart && L.index <= inf.z.itemTable.headerEnd;
      const pos = th ? 'tableHeader' : rel < 0.3 ? 'top' : rel > 0.72 ? 'bottom' : '';
      if (pos && goodKeys.has(key(L) + '|' + pos + '|' + Math.round(rel * 40))) { li.push(L.index); wi.push(...L.wordIndex); }
    }
    maxShare = Math.max(maxShare, inf.lines.length ? li.length / inf.lines.length : 0);
    perPage.push({ page: inf.p.index, wordIndex: wi, lineIndex: li });
  }
  if (maxShare > 0.7 || sameBodyOnTwoPages(infos)) return { ...empty, looksLikeCopies: true };   // whole pages repeat = copies (A9), not a header
  const blocks: RepeatedBlock[] = good.map(([, h]) => ({
    text: h.k, pages: [...h.pages].sort((a, b) => a - b), position: h.pos, y: h.ys.reduce((a, b) => a + b, 0) / h.ys.length,
  })).sort((a, b) => a.y - b.y);
  return { blocks, perPage, looksLikeCopies: false };
}
