// src/layout/order.ts
// Reading order for the odd cases: two text columns side by side (supplier left, invoice details right;
// Bill To left, Ship To right) are read one column after the other. Tables and thermal receipts are read row by row.
import type { OcrPage, Word } from '../core/types.ts';
import { layoutLines, type Line } from './lines.ts';
import { findPartyLabels, headerGroups } from './zoneAnchors.ts';

export interface ColumnBandInfo { lineStart: number; lineEnd: number; gutterX: number }   // lineEnd exclusive
export interface ReadingOrder { words: Word[]; text: string; twoColumn: ColumnBandInfo[] }

const NUM = /^[^0-9]*[0-9][0-9,]*(\.[0-9]+)?%?$/;

/** A vertical gutter all words of the line stay clear of? Returns the side of each word, or null. */
function sides(L: Line, g: number): ('l' | 'r')[] | null {
  const out: ('l' | 'r')[] = [];
  for (const w of L.words) {
    const x2 = w.x + Math.max(0, w.w);
    if (x2 <= g) out.push('l'); else if (w.x >= g) out.push('r'); else return null;
  }
  return out;
}

/** A table row or table header ends a text block: right side mostly numbers, or three or more column-header words. */
function isTableLine(L: Line, g: number): boolean {
  const right = L.words.filter((w) => w.x >= g);
  const nums = right.filter((w) => NUM.test(w.text)).length;
  if (right.length >= 2 && nums >= 0.6 * right.length) return true;
  if (nums >= 4) return true;                 // four or more numbers on one side: an item row, even with a long description beside them
  return headerGroups(L.text).size >= 3;
}

/** Candidate gutters for a band starting at line k: its own gaps, plus the gaps of the next two lines
 *  (a label line such as 'Bill To:  Ship To:' has short words, so the gutter of the address lines below it also fits). */
function gutterCandidates(lines: Line[], k: number): number[] {
  const gaps: number[] = [];
  for (let j = k; j < Math.min(lines.length, k + 3); j++) {
    const L = lines[j]!;
    if (L.segments.length !== 2) continue;
    for (let i = 1; i < L.segments.length; i++) gaps.push((L.segments[i - 1]!.x2 + L.segments[i]!.x) / 2);
  }
  return gaps;
}

/** Two-column bands of at least 3 lines. A right side that is mostly numbers is a table, not a block; table rows and table headers end a band. */
export function findTwoColumnBands(lines: Line[]): ColumnBandInfo[] {
  const bands: ColumnBandInfo[] = [];
  let k = 0;
  while (k < lines.length) {
    const L = lines[k]!;
    let found: ColumnBandInfo | null = null;
    if (L.segments.length === 2 && !headerGroups(L.text).size) {
      for (const g of gutterCandidates(lines, k)) {
        let e = k;
        let leftN = 0, rightN = 0, rightNum = 0, rightAll = 0;
        while (e < lines.length) {
          const s = sides(lines[e]!, g);
          if (!s || lines[e]!.segments.length > 2 || isTableLine(lines[e]!, g)) break;
          if (e > k && findPartyLabels([lines[e]!]).length > 0) break;   // 'Bill To: | Ship To:' starts a new block, it is not the end of the one above
          lines[e]!.words.forEach((w, j) => {
            if (s[j] === 'r') { rightAll++; if (NUM.test(w.text)) rightNum++; }
          });
          if (s.includes('l')) leftN++;
          if (s.includes('r')) rightN++;
          e++;
        }
        if (e - k >= 3 && leftN >= 2 && rightN >= 2 && rightNum < 0.6 * Math.max(1, rightAll)) { found = { lineStart: k, lineEnd: e, gutterX: g }; break; }
      }
    }
    if (found) { bands.push(found); k = found.lineEnd; } else k++;
  }
  return bands;
}

/** Pages narrower than this are thermal receipts: one column, read top to bottom, never split. */
export const THIN_PAGE_WIDTH = 320;

export function readingOrder(page: OcrPage): ReadingOrder {
  const { lines } = layoutLines(page);
  const bands = page.width > 0 && page.width < THIN_PAGE_WIDTH ? [] : findTwoColumnBands(lines);
  const out: Word[] = [];
  const textLines: string[] = [];
  let k = 0;
  while (k < lines.length) {
    const band = bands.find((b) => b.lineStart === k);
    if (!band) { out.push(...lines[k]!.words); textLines.push(lines[k]!.text); k++; continue; }
    for (const side of ['l', 'r'] as const) {
      for (let i = band.lineStart; i < band.lineEnd; i++) {
        const L = lines[i]!;
        const ws = L.words.filter((w) => (side === 'l') === (w.x + Math.max(0, w.w) <= band.gutterX));
        if (ws.length) { out.push(...ws); textLines.push(ws.map((w) => w.text).join(' ')); }
      }
    }
    k = band.lineEnd;
  }
  return { words: out, text: textLines.join('\n'), twoColumn: bands };
}
