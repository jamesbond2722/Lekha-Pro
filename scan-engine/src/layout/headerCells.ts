// src/layout/headerCells.ts
// Builds table header cells from 1 to 3 header lines: stacked words ("Taxable" over "Value") become one cell,
// a wide parent ("CGST" over "Rate" and "Amt") becomes a prefix for its children.
import type { Word } from '../core/types.ts';
import type { Line } from './lines.ts';
import { headerGroups } from './zoneAnchors.ts';

export interface HeaderCell { text: string; x1: number; x2: number; words: Word[]; row: number }
export interface Leaf { label: string; x1: number; x2: number; words: Word[] }

/** What the data rows say about vertical structure: empty strips, and where words start and end. */
export interface Gutter { x1: number; x2: number }
export interface DataProfile { gutters: Gutter[]; lefts: number[]; rights: number[] }
export function dataProfile(dataLines: Line[], minWidth: number): DataProfile {
  const iv: [number, number][] = [];
  for (const L of dataLines) for (const w of L.words) iv.push([w.x, w.x + Math.max(0, w.w)]);
  iv.sort((a, b) => a[0] - b[0]);
  const gutters: Gutter[] = [];
  let reach = -Infinity;
  for (const [a, b] of iv) {
    if (reach !== -Infinity && a - reach >= minWidth) gutters.push({ x1: reach, x2: a });
    reach = Math.max(reach, b);
  }
  return { gutters, lefts: iv.map((v) => v[0]), rights: iv.map((v) => v[1]) };
}

export interface CellOptions { gapFactor?: number; profile?: DataProfile; dataRows?: number }

/** Words closer than gapFactor x height are one cell. A smaller gap is still a cell border when an empty data gutter
 *  lies under it with data words touching it and the two words are different kinds of header word (or, with 3+ data rows, data touches both sides). */
export function buildHeaderCells(headerLines: Line[], opts: CellOptions = {}): HeaderCell[] {
  const gapFactor = opts.gapFactor ?? 0.5;
  const cells: HeaderCell[] = [];
  headerLines.forEach((L, row) => {
    let cur: Word[] = [];
    let right = -Infinity;
    const flush = (): void => {
      if (cur.length === 0) return;
      cells.push({ text: cur.map((w) => w.text).join(' '), x1: cur[0]!.x, x2: Math.max(...cur.map((w) => w.x + Math.max(0, w.w))), words: cur, row });
      cur = [];
    };
    for (const w of L.words) {
      const gap = w.x - right;
      if (cur.length > 0 && (gap > gapFactor * L.h || gutterBetween(opts, right, w.x, cur[cur.length - 1]!, w, L.h))) flush();
      cur.push(w);
      right = Math.max(right, w.x + Math.max(0, w.w));
    }
    flush();
  });
  return cells;
}

function gutterBetween(o: CellOptions, a: number, b: number, wa: Word, wb: Word, h: number): boolean {
  const p = o.profile;
  if (!p || b - a <= 0.3) return false;
  const gap = b - a;
  if (!p.gutters.some((g) => Math.min(g.x2, b) - Math.max(g.x1, a) >= 0.7 * gap)) return false;
  const left = p.rights.some((r) => r >= a - 0.8 * h && r <= a + 1);
  const right = p.lefts.some((l) => l >= b - 1 && l <= b + 0.8 * h);
  if (!left && !right) return false;                       // a header wider than its data is not a split
  const ga = headerGroups(wa.text.replace(/\./g, '')), gb = headerGroups(wb.text.replace(/\./g, ''));
  const differ = ga.size > 0 && gb.size > 0 && ![...ga].some((g) => gb.has(g));
  return differ || (left && right && (o.dataRows ?? 0) >= 3);
}

const width = (c: { x1: number; x2: number }): number => Math.max(1, c.x2 - c.x1);
function overlapFrac(a: { x1: number; x2: number }, b: { x1: number; x2: number }): number {
  const ov = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  return ov <= 0 ? 0 : ov / Math.min(width(a), width(b));
}

export function mergeHeaderCells(cells: HeaderCell[]): Leaf[] {
  // 1. parents: a cell lying over two or more cells of ONE other row
  const parentOf = new Map<HeaderCell, HeaderCell[]>();
  for (const p of cells) {
    const rows = new Map<number, HeaderCell[]>();
    for (const c of cells) {
      if (c.row === p.row) continue;
      const covered = Math.min(p.x2, c.x2) - Math.max(p.x1, c.x1);
      if (covered > 0 && covered / width(c) >= 0.5) (rows.get(c.row) ?? rows.set(c.row, []).get(c.row)!).push(c);
    }
    for (const kids of rows.values()) if (kids.length >= 2 && width(p) > Math.max(...kids.map(width))) parentOf.set(p, kids);
  }
  const leaves = cells.filter((c) => !parentOf.has(c));
  // 2. stack leaves of different rows that sit over each other
  const uf = leaves.map((_, i) => i);
  const find = (i: number): number => (uf[i] === i ? i : (uf[i] = find(uf[i]!)));
  for (let i = 0; i < leaves.length; i++) {
    for (let j = i + 1; j < leaves.length; j++) {
      if (leaves[i]!.row !== leaves[j]!.row && overlapFrac(leaves[i]!, leaves[j]!) >= 0.3) uf[find(i)] = find(j);
    }
  }
  const groups = new Map<number, HeaderCell[]>();
  leaves.forEach((c, i) => (groups.get(find(i)) ?? groups.set(find(i), []).get(find(i))!).push(c));
  const out: Leaf[] = [];
  for (const g of groups.values()) {
    g.sort((a, b) => a.row - b.row || a.x1 - b.x1);
    const prefix: string[] = [];
    for (const [p, kids] of parentOf) if (g.some((c) => kids.includes(c)) && !prefix.includes(p.text)) prefix.push(p.text);
    out.push({
      label: [...prefix, ...g.map((c) => c.text)].join(' '),
      x1: Math.min(...g.map((c) => c.x1)), x2: Math.max(...g.map((c) => c.x2)),
      words: g.flatMap((c) => c.words),
    });
  }
  return out.sort((a, b) => a.x1 - b.x1);
}
