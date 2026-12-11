// Tiny page builder for hand-made header tests: rows of [x, y, text] (size 10). Words are split on spaces.
import type { OcrPage, Word } from '../../src/core/types.ts';
import { gstinCheckChar14 } from '../../src/extract/gstBasics.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import { makeHeaderInput } from '../../src/extract/header.ts';

export type Row = [number, number, string] | [number, number, string, number];
export function mkPage(rows: Row[], width = 595, height = 842): OcrPage {
  const words: Word[] = [];
  for (const r of rows) {
    const size = r[3] ?? 10;
    let x = r[0];
    for (const t of r[2].split(' ')) {
      if (t === '') { x += size * 0.3; continue; }
      const w = t.length * size * 0.52;
      words.push({ text: t, x, y: r[1], w, h: size });
      x += w + size * 0.3;
    }
  }
  return { index: 0, width, height, words };
}
export const hint = { fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09' };
export const input = (rows: Row[]) => { const p = mkPage(rows); return makeHeaderInput(p, segmentPage(p), true); };
export function gstin(state: string, pan: string, n = '1'): string { const f = state + pan + n + 'Z'; return f + gstinCheckChar14(f); }
export const G1 = gstin('27', 'AAAPA1234A');
export const G2 = gstin('29', 'BBBPB5678B');
export const OURS = gstin('29', 'CCCPC9999C');
