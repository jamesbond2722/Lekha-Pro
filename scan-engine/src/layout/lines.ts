// src/layout/lines.ts
// Turns loose words into ordered text lines. No meaning is read here, only positions.
// Origin top-left, y grows downward (same as the OcrPage contract).
import type { OcrPage, Word } from '../core/types.ts';

/** A run of words on one line. `x`/`x2` are the left and right edges. */
export interface Span { words: Word[]; text: string; x: number; x2: number }

export interface Line {
  index: number;
  y: number;            // mean vertical centre
  top: number; bottom: number;
  h: number;            // median word height of the line
  x: number; x2: number;
  words: Word[];        // left to right
  wordIndex: number[];  // index of each word in page.words (same order as `words`)
  text: string;
  chunks: Span[];       // words closer than chunkGap x h: one text chunk ("Description of Goods")
  segments: Span[];     // chunks closer than segmentGap x h: one block side ("Bill To ..." left, "Ship To ..." right)
}

export interface LineOptions {
  overlap?: number;       // vertical overlap share needed to join a line (default 0.5)
  chunkGap?: number;      // default 0.6 (a normal space is about 0.3 x height)
  segmentGap?: number;    // default 3.0
  dropWatermark?: boolean; // default true (F6)
}
export interface LayoutLines { lines: Line[]; ignored: { index: number; reason: 'invalid' | 'watermark' }[] }

const WATERMARK_WORDS = ['original', 'duplicate', 'triplicate', 'copy', 'draft', 'sample', 'cancelled', 'canceled', 'confidential'];

export function isUsableWord(w: Word): boolean {
  return !!w && typeof w.text === 'string' && w.text.trim() !== '' &&
    Number.isFinite(w.x) && Number.isFinite(w.y) && Number.isFinite(w.w) && Number.isFinite(w.h);
}
export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
/** Median of the positive word heights (10 when there are none). */
export function medianHeight(words: Word[]): number {
  const hs = words.filter((w) => isUsableWord(w) && w.h > 0).map((w) => w.h);
  return hs.length === 0 ? 10 : median(hs);
}
const plain = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');

/** Big diagonal 'ORIGINAL' style words. Needs at least two of them, or one that is 3x the normal height. */
export function findWatermarkWords(words: Word[]): number[] {
  const mh = medianHeight(words);
  const hits: number[] = [];
  words.forEach((w, i) => {
    if (isUsableWord(w) && w.h >= 1.6 * mh && WATERMARK_WORDS.includes(plain(w.text))) hits.push(i);
  });
  if (hits.length >= 2) return hits;
  return hits.filter((i) => words[i]!.h >= 3 * mh);
}

export function layoutLines(page: OcrPage, opts: LineOptions = {}): LayoutLines {
  const overlapFrac = opts.overlap ?? 0.5;
  const ignored: LayoutLines['ignored'] = [];
  const words = page.words ?? [];
  const wm = new Set(opts.dropWatermark === false ? [] : findWatermarkWords(words));
  const mh = medianHeight(words);
  const items: { i: number; w: Word; eh: number; cy: number }[] = [];
  words.forEach((w, i) => {
    if (!isUsableWord(w)) { ignored.push({ index: i, reason: 'invalid' }); return; }
    if (wm.has(i)) { ignored.push({ index: i, reason: 'watermark' }); return; }
    const eh = w.h > 0 ? w.h : mh;
    items.push({ i, w, eh, cy: w.y + eh / 2 });
  });
  items.sort((a, b) => a.cy - b.cy || a.w.x - b.w.x || a.i - b.i);

  const groups: { it: typeof items; sTop: number; sBot: number }[] = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    if (g) {
      const n = g.it.length;
      const lt = g.sTop / n, lb = g.sBot / n;
      const ov = Math.min(lb, it.w.y + it.eh) - Math.max(lt, it.w.y);
      if (ov > 0 && ov >= overlapFrac * Math.min(it.eh, lb - lt)) {
        g.it.push(it); g.sTop += it.w.y; g.sBot += it.w.y + it.eh; continue;
      }
    }
    groups.push({ it: [it], sTop: it.w.y, sBot: it.w.y + it.eh });
  }
  const lines = groups.map((g, index) => buildLine(g.it, index, opts));
  return { lines, ignored };
}

export function groupIntoLines(page: OcrPage, opts: LineOptions = {}): Line[] {
  return layoutLines(page, opts).lines;
}

const spanOf = (ws: Word[]): Span => ({
  words: ws, text: ws.map((w) => w.text).join(' '),
  x: ws[0]!.x, x2: Math.max(...ws.map((w) => w.x + Math.max(0, w.w))),
});

function buildLine(its: { i: number; w: Word; eh: number }[], index: number, opts: LineOptions): Line {
  const sorted = [...its].sort((a, b) => a.w.x - b.w.x || a.i - b.i);
  const words = sorted.map((s) => s.w);
  const h = median(sorted.map((s) => s.eh));
  const chunkGap = (opts.chunkGap ?? 0.6) * h, segGap = (opts.segmentGap ?? 3) * h;
  const chunks: Span[] = [], segments: Span[] = [];
  let cw: Word[] = [], sw: Word[] = [], right = -Infinity;
  for (const w of words) {
    const gap = w.x - right;
    if (cw.length > 0 && gap > chunkGap) { chunks.push(spanOf(cw)); cw = []; }
    if (sw.length > 0 && gap > segGap) { segments.push(spanOf(sw)); sw = []; }
    cw.push(w); sw.push(w);
    right = Math.max(right, w.x + Math.max(0, w.w));
  }
  if (cw.length) chunks.push(spanOf(cw));
  if (sw.length) segments.push(spanOf(sw));
  const top = Math.min(...sorted.map((s) => s.w.y));
  const bottom = Math.max(...sorted.map((s) => s.w.y + s.eh));
  return {
    index, y: (top + bottom) / 2, top, bottom, h,
    x: words[0]!.x, x2: Math.max(...words.map((w) => w.x + Math.max(0, w.w))),
    words, wordIndex: sorted.map((s) => s.i), text: words.map((w) => w.text).join(' '), chunks, segments,
  };
}
