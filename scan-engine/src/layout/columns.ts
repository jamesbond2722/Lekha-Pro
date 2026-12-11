// src/layout/columns.ts
// Column bands of a table from its header words, calibrated with the data rows below.
// A word is given to the band it overlaps most; right-aligned numbers are tie-broken by their right edge.
import type { Word } from '../core/types.ts';
import { median, type Line } from './lines.ts';
import { buildHeaderCells, mergeHeaderCells, dataProfile } from './headerCells.ts';
import { isEndLine } from './zoneAnchors.ts';

export type Align = 'left' | 'right' | 'center' | 'mixed';
export interface ColumnBand {
  index: number; label: string;
  x1: number; x2: number;             // boundaries used to give words to this band (first/last reach +-Infinity)
  headerX1: number; headerX2: number; // where the header words really are
  align: Align; refLeft: number; refRight: number; dataCount: number;
}
export interface ColumnOptions { headerEnd?: number; endRow?: number; maxDataRows?: number }
export interface Cell { band: number; words: Word[]; text: string; crossing: boolean }

const NUMERIC = /^[^0-9]*[0-9][0-9,]*(\.[0-9]*)?%?$/;

function isHeaderLike(L: Line, prev: Line): boolean {
  return !L.words.some((w) => /[0-9]/.test(w.text)) && L.top - prev.bottom <= 1.2 * Math.max(L.h, prev.h);
}

/** Finds the bands. `headerRowIndex` is the first header line; following header-like lines (max 2) join it. */
export function findColumnBands(lines: Line[], headerRowIndex: number, opts: ColumnOptions = {}): ColumnBand[] {
  const first = lines[headerRowIndex];
  if (!first) return [];
  let hEnd = headerRowIndex;
  if (opts.headerEnd !== undefined) hEnd = Math.min(lines.length - 1, Math.max(headerRowIndex, opts.headerEnd));
  else while (hEnd - headerRowIndex < 2 && lines[hEnd + 1] && isHeaderLike(lines[hEnd + 1]!, lines[hEnd]!)) hEnd++;
  // data rows: stop at the first end line (totals), or at the given row
  const data: Line[] = [];
  let stop = opts.endRow ?? lines.length;
  const widthGuess = Math.max(...lines.map((l) => l.x2));
  for (let k = hEnd + 1; k < stop && data.length < (opts.maxDataRows ?? 80); k++) {
    if (opts.endRow === undefined && isEndLine(lines[k]!, widthGuess)) { stop = k; break; }
    data.push(lines[k]!);
  }
  const cells = buildHeaderCells(lines.slice(headerRowIndex, hEnd + 1), {
    profile: dataProfile(data, 0.2 * first.h), dataRows: data.length,
  });
  const leaves = mergeHeaderCells(cells);
  if (leaves.length === 0) return [];
  const bands: ColumnBand[] = leaves.map((lf, i) => ({
    index: i, label: lf.label, x1: -Infinity, x2: Infinity, headerX1: lf.x1, headerX2: lf.x2,
    align: 'mixed', refLeft: lf.x1, refRight: lf.x2, dataCount: 0,
  }));
  setBounds(bands, bands.map((b) => [b.headerX1, b.headerX2] as [number, number]));
  calibrate(bands, data);
  return bands;
}

function setBounds(bands: ColumnBand[], ext: [number, number][]): void {
  bands.forEach((b, i) => {
    b.x1 = i === 0 ? -Infinity : (ext[i - 1]![1] + ext[i]![0]) / 2;
    b.x2 = i === bands.length - 1 ? Infinity : (ext[i]![1] + ext[i + 1]![0]) / 2;
  });
}

function overlapOf(w: Word, b: { x1: number; x2: number }): number {
  return Math.min(w.x + Math.max(0, w.w), b.x2) - Math.max(w.x, b.x1);
}

function calibrate(bands: ColumnBand[], data: Line[]): void {
  const edges = bands.map(() => ({ l: [] as number[], r: [] as number[], c: [] as number[], num: 0 }));
  const ext: [number, number][] = bands.map((b) => [b.headerX1, b.headerX2]);
  for (const L of data) {
    for (const cell of assignWordsToColumns(L, bands)) {
      if (cell.words.length === 0 || cell.crossing) continue;
      const e = edges[cell.band]!;
      const l = cell.words[0]!.x, r = Math.max(...cell.words.map((w) => w.x + Math.max(0, w.w)));
      e.l.push(l); e.r.push(r); e.c.push((l + r) / 2);
      if (cell.words.every((w) => NUMERIC.test(w.text))) e.num++;
      ext[cell.band] = [Math.min(ext[cell.band]![0], l), Math.max(ext[cell.band]![1], r)];
    }
  }
  const mad = (xs: number[]): number => { const m = median(xs); return median(xs.map((x) => Math.abs(x - m))); };
  bands.forEach((b, i) => {
    const e = edges[i]!;
    b.dataCount = e.l.length;
    if (e.l.length === 0) return;
    const spreads: [Align, number][] = [['right', mad(e.r)], ['left', mad(e.l)], ['center', mad(e.c)]];
    spreads.sort((a, c) => a[1] - c[1]);
    b.align = e.l.length >= 2 && spreads[0]![1] <= 2 ? spreads[0]![0] : 'mixed';
    if (e.num > e.l.length / 2 && mad(e.r) <= 2 && e.l.length >= 2) b.align = 'right';
    b.refLeft = median(e.l); b.refRight = median(e.r);
  });
  // new boundaries from the real data extents
  const clean = ext.map((x, i) => (x[0] <= x[1] ? x : [bands[i]!.headerX1, bands[i]!.headerX2] as [number, number]));
  for (let i = 0; i < clean.length - 1; i++) {
    if (clean[i]![1] > clean[i + 1]![0]) {       // overlap: cut in the middle of the overlap
      const m = (clean[i]![1] + clean[i + 1]![0]) / 2;
      clean[i] = [clean[i]![0], m]; clean[i + 1] = [m, clean[i + 1]![1]];
    }
  }
  setBounds(bands, clean);
}

/** Gives every word of one line to a band. Always returns one Cell per band (empty cells included). */
export function assignWordsToColumns(line: Line, bands: ColumnBand[]): Cell[] {
  const cells: Cell[] = bands.map((b) => ({ band: b.index, words: [], text: '', crossing: false }));
  if (bands.length === 0) return cells;
  for (const w of line.words) {
    const ww = Math.max(w.w, 0.01);
    const ovs = bands.map((b) => ({ b, ov: overlapOf(w, b) })).filter((o) => o.ov > 0).sort((a, c) => c.ov - a.ov);
    let pick = ovs[0]?.b;
    if (!pick) {       // zero-width or in a gap: nearest centre
      const cx = w.x + Math.max(0, w.w) / 2;
      pick = bands.reduce((a, b) => (Math.abs((b.headerX1 + b.headerX2) / 2 - cx) < Math.abs((a.headerX1 + a.headerX2) / 2 - cx) ? b : a));
    }
    let crossing = false;
    if (ovs.length >= 2 && ovs[1]!.ov / ww >= 0.25) {
      const dist = (b: ColumnBand): number =>
        b.align === 'right' ? Math.abs(w.x + w.w - b.refRight) : b.align === 'left' ? Math.abs(w.x - b.refLeft)
          : b.align === 'center' ? Math.abs(w.x + w.w / 2 - (b.refLeft + b.refRight) / 2) : Infinity;
      const a = ovs[0]!.b, c = ovs[1]!.b;
      const da = dist(a), dc = dist(c);
      if (Math.min(da, dc) !== Infinity) { pick = dc < da ? c : a; crossing = Math.min(da, dc) > 2; }
      else crossing = true;
    }
    const cell = cells[pick.index]!;
    cell.words.push(w);
    if (crossing) cell.crossing = true;
  }
  for (const c of cells) { c.words.sort((a, b) => a.x - b.x); c.text = c.words.map((w) => w.text).join(' '); }
  return cells;
}
