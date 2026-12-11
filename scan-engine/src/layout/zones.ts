// src/layout/zones.ts
// Cuts a page into zones: header, party blocks, item table, totals, HSN summary, footer.
// Anchor words decide; every zone may be null when its anchors are missing (never a guess presented as certain).
import type { OcrPage, Word } from '../core/types.ts';
import { layoutLines, median, type Line, type LineOptions } from './lines.ts';
import { findHeaderWindows, findPartyLabels, isEndLine, isFooterLine, type PartyRole } from './zoneAnchors.ts';

export type ZoneName = 'header' | 'party' | 'itemTable' | 'totals' | 'hsnSummary' | 'footer';
export interface Zone {
  name: ZoneName; lineStart: number; lineEnd: number;     // lineEnd is exclusive
  x1: number; y1: number; x2: number; y2: number;
  words: Word[]; wordIndex: number[]; confidence: number; // 0..1
}
export interface PartyZone extends Zone { role: PartyRole; label: string }
export interface TableZone extends Zone {
  headerStart: number; headerEnd: number;                 // inclusive line indexes; -1 when no header was found
  firstRow: number; headerFound: boolean; endReason: 'anchor' | 'gap' | 'footer' | 'page_end';
}
export interface PageZones {
  page: number; lines: Line[];
  header: Zone | null; partyBlocks: PartyZone[]; itemTable: TableZone | null;
  totalsBlock: Zone | null; hsnSummary: Zone | null; footer: Zone | null;
  ignored: { index: number; reason: 'invalid' | 'watermark' }[];
}
export interface ZoneOptions { lines?: Line[]; lineOptions?: LineOptions; repeatedWords?: Set<number> }

function makeZone<T extends Zone>(name: ZoneName, lines: Line[], s: number, e: number, conf: number,
  pick?: (L: Line) => { w: Word; i: number }[]): Zone {
  const ws: Word[] = [], ix: number[] = [];
  for (let k = s; k < e; k++) {
    const L = lines[k]!;
    if (pick) for (const p of pick(L)) { ws.push(p.w); ix.push(p.i); }
    else L.words.forEach((w, j) => { ws.push(w); ix.push(L.wordIndex[j]!); });
  }
  const box = ws.length ? {
    x1: Math.min(...ws.map((w) => w.x)), y1: Math.min(...ws.map((w) => w.y)),
    x2: Math.max(...ws.map((w) => w.x + Math.max(0, w.w))), y2: Math.max(...ws.map((w) => w.y + Math.max(0, w.h))),
  } : { x1: 0, y1: 0, x2: 0, y2: 0 };
  return { name, lineStart: s, lineEnd: e, ...box, words: ws, wordIndex: ix, confidence: conf } as T;
}

function lineHasNumbers(L: Line, n: number): boolean {
  return L.words.filter((w) => /^[^0-9]*[0-9][0-9,]*(\.[0-9]+)?%?$/.test(w.text)).length >= n;
}

/** Last resort when no header words exist: the longest run of lines that carry 2+ numbers. */
function numericRun(lines: Line[], from: number): { s: number; e: number } | null {
  let best: { s: number; e: number } | null = null;
  let s = -1, miss = 0, last = -1;
  for (let k = from; k <= lines.length; k++) {
    const ok = k < lines.length && lineHasNumbers(lines[k]!, 2);
    if (ok) { if (s < 0) s = k; last = k; miss = 0; }
    else if (s >= 0 && (++miss > 1 || k === lines.length)) {
      if (last - s + 1 >= 3 && (!best || last - s > best.e - best.s)) best = { s, e: last };
      s = -1; miss = 0;
    }
  }
  return best;
}

export function segmentPage(page: OcrPage, opts: ZoneOptions = {}): PageZones {
  const ll = opts.lines ? { lines: opts.lines, ignored: [] } : layoutLines(page, opts.lineOptions);
  const lines = ll.lines;
  const out: PageZones = { page: page.index, lines, header: null, partyBlocks: [], itemTable: null, totalsBlock: null, hsnSummary: null, footer: null, ignored: ll.ignored };
  if (lines.length === 0) return out;
  const thin = page.width > 0 && page.width < 320;
  const rep = opts.repeatedWords ?? new Set<number>();
  const isRepeated = (L: Line): boolean => rep.size > 0 && L.wordIndex.filter((i) => rep.has(i)).length >= 0.6 * L.words.length;

  const windows = findHeaderWindows(lines, thin);
  const itemWin = windows.find((w) => w.kind === 'item');
  const hsnWin = windows.find((w) => w.kind === 'summary' && (!itemWin || w.start > itemWin.end) && w.groups.includes('hsn'));
  const pitch = median(lines.slice(1).map((L, i) => L.y - lines[i]!.y)) || lines[0]!.h * 1.5;

  // ---- item table ----
  let tStart = -1, hs = -1, he = -1, conf = 0.9;
  if (itemWin) { hs = itemWin.start; he = itemWin.end; tStart = he + 1; }
  else {
    const run = numericRun(lines, 0);
    if (run) { tStart = run.s; conf = 0.35; }
  }
  let tEnd = lines.length, reason: TableZone['endReason'] = 'page_end';
  if (tStart >= 0) {
    for (let k = tStart; k < lines.length; k++) {
      const L = lines[k]!;
      if (isEndLine(L, page.width, thin)) { tEnd = k; reason = 'anchor'; break; }
      if (isRepeated(L) && k > tStart) { tEnd = k; reason = 'footer'; break; }
      if (hsnWin && k >= hsnWin.start) { tEnd = k; reason = 'anchor'; break; }
      const nxt = lines[k + 1];
      if (nxt && k > tStart && nxt.top - L.bottom > 3.5 * pitch && !lineHasNumbers(nxt, 2)) { tEnd = k + 1; reason = 'gap'; break; }
    }
    if (tEnd > tStart || hs >= 0) {
      const t = makeZone<TableZone>('itemTable', lines, hs >= 0 ? hs : tStart, Math.max(tEnd, tStart), conf);
      Object.assign(t, { headerStart: hs, headerEnd: he, firstRow: tStart, headerFound: hs >= 0, endReason: reason });
      out.itemTable = t as TableZone;
    }
  }
  const tableEnd = out.itemTable ? out.itemTable.lineEnd : -1;

  // ---- footer, HSN summary, totals ----
  let fStart = -1;
  for (let k = Math.max(0, tableEnd); k < lines.length; k++) {
    if (isFooterLine(lines[k]!) || (isRepeated(lines[k]!) && k > Math.max(0, tableEnd))) { fStart = k; break; }
  }
  const hsnStart = hsnWin && hsnWin.start >= Math.max(0, tableEnd) ? hsnWin.start : -1;
  if (hsnStart >= 0) {
    let e = lines.length;
    for (let k = hsnWin!.end + 1; k < lines.length; k++) if (isFooterLine(lines[k]!) || (fStart >= 0 && k >= fStart)) { e = k; break; }
    out.hsnSummary = makeZone('hsnSummary', lines, hsnStart, e, 0.85);
  }
  if (fStart >= 0) out.footer = makeZone('footer', lines, fStart, lines.length, 0.8);
  if (tableEnd >= 0 && tableEnd < lines.length && reason !== 'footer') {
    const cands = [hsnStart, fStart].filter((v) => v > tableEnd);
    const e = cands.length ? Math.min(...cands) : lines.length;
    if (e > tableEnd) out.totalsBlock = makeZone('totals', lines, tableEnd, e, reason === 'anchor' ? 0.85 : 0.5);
  }
  // an HSN summary must not sit inside the footer range twice
  if (out.hsnSummary && out.footer && out.hsnSummary.lineStart >= out.footer.lineStart) out.hsnSummary = null;

  // ---- party blocks ----
  const limit = out.itemTable ? out.itemTable.lineStart : (tStart >= 0 ? tStart : lines.length);
  const labels = findPartyLabels(lines).filter((h) => h.lineIndex < limit);
  for (const h of labels) {
    const L = lines[h.lineIndex]!;
    const sameLine = labels.filter((o) => o.lineIndex === h.lineIndex && o.x > h.x).map((o) => o.x);
    const x1 = h.x - 8;
    let x2 = sameLine.length ? Math.min(...sameLine) - 2 : page.width > 0 ? page.width : Infinity;
    if (!sameLine.length) {   // a far segment on the label line is another block (invoice details)
      const nextSeg = L.segments.find((s) => s.x > h.x + 4 && s.x > L.words[h.wordPos]!.x + L.h);
      if (nextSeg) x2 = Math.min(x2, nextSeg.x - 1);
    }
    const take = (Ln: Line): { w: Word; i: number }[] => takeRange(Ln, x1, x2);
    let e = h.lineIndex + 1, lastY = L.bottom;
    for (; e < limit; e++) {
      const Ln = lines[e]!;
      const got = take(Ln);
      if (got.length === 0) continue;
      if (Ln.top - lastY > 2.6 * pitch) break;
      if (labels.some((o) => o.lineIndex === e && o.x >= x1 && o.x < x2)) break;
      lastY = Ln.bottom;
    }
    // trim trailing lines that gave no words
    let end = e;
    while (end > h.lineIndex + 1 && take(lines[end - 1]!).length === 0) end--;
    const pz = makeZone<PartyZone>('party', lines, h.lineIndex, end, 0.75, take) as PartyZone;
    pz.role = h.role; pz.label = h.label;
    out.partyBlocks.push(pz);
  }
  // ---- header: above the first party block or the table ----
  const hdrEnd = Math.min(limit, ...out.partyBlocks.map((p) => p.lineStart), lines.length);
  if (hdrEnd > 0) out.header = makeZone('header', lines, 0, hdrEnd, tStart >= 0 || labels.length ? 0.8 : 0.4);
  return out;
}

/** Words of one line inside [x1,x2) that stay together (gap <= 5 x height). */
function takeRange(L: Line, x1: number, x2: number): { w: Word; i: number }[] {
  const got: { w: Word; i: number }[] = [];
  let right = -Infinity;
  L.words.forEach((w, j) => {
    if (w.x < x1 || w.x >= x2) return;
    if (got.length > 0 && w.x - right > 5 * L.h) return;
    got.push({ w, i: L.wordIndex[j]! });
    right = Math.max(right, w.x + Math.max(0, w.w));
  });
  return got;
}
