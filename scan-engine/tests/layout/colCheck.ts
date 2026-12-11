// tests/layout/colCheck.ts : judges column bands against the generator's printed columns.
import { generateBill } from '../../src/fixtures/generator.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import { findColumnBands, assignWordsToColumns } from '../../src/layout/columns.ts';
import type { ColKey } from '../../src/fixtures/style.ts';

export interface ColVerdict { ok: boolean; problems: string[]; bands: number; printed: number }

export function judgeColumns(t: string, seed: number): ColVerdict {
  const g = generateBill(t as never, seed);
  const problems: string[] = [];
  const page = g.doc.pages[0]!;
  const z = segmentPage(page);
  const it = z.itemTable;
  if (!it || !it.headerFound) return { ok: false, problems: ['no item table header'], bands: 0, printed: g.printedColumns.length };
  const bands = findColumnBands(z.lines, it.headerStart, { headerEnd: it.headerEnd, endRow: it.lineEnd });
  const printed = g.printedColumns as ColKey[];
  if (bands.length !== printed.length) problems.push(`bands ${bands.length} != printed ${printed.length}: ${bands.map((b) => b.label).join(' | ')}`);
  // find the band of a data word by cell assignment on the table rows
  const rows = z.lines.slice(it.firstRow, it.lineEnd);
  const bandOf = (text: string): string[] => {
    const hit: string[] = [];
    for (const L of rows) for (const c of assignWordsToColumns(L, bands)) if (c.words.some((w) => w.text === text)) hit.push(bands[c.band]!.label);
    return hit;
  };
  const has = (k: ColKey): boolean => printed.includes(k);
  for (const l of g.truth.lines.slice(0, 6)) {
    if (has('hsn') && l.hsn) {
      const labs = bandOf(l.hsn);
      if (labs.length === 0 || !labs.every((x) => /hsn|sac/i.test(x))) problems.push(`hsn ${l.hsn} landed in [${labs.join(',')}]`);
    }
  }
  return { ok: problems.length === 0, problems, bands: bands.length, printed: printed.length };
}

/** Thermal receipts (T4) print one column: an 'Item' band (name and 'qty x rate') and an 'Amount' band (line amount, right edge). */
export function judgeThermal(seed: number): { ok: boolean; problems: string[] } {
  const g = generateBill('T4', seed);
  const problems: string[] = [];
  const z = segmentPage(g.doc.pages[0]!);
  const it = z.itemTable;
  if (!it || !it.headerFound) return { ok: false, problems: ['no item table header'] };
  const bands = findColumnBands(z.lines, it.headerStart, { headerEnd: it.headerEnd, endRow: it.lineEnd });
  if (bands.length !== 2 || !/item/i.test(bands[0]!.label) || !/amount/i.test(bands[1]!.label)) problems.push(`bands: ${bands.map((b) => b.label).join(' | ')}`);
  else {
    const rows = z.lines.slice(it.firstRow, it.lineEnd).filter((L) => /^[0-9.,]+( [A-Za-z]+)? x [0-9.,]+ [0-9.,]+$/.test(L.text));
    if (rows.length < g.truth.lines.length) problems.push(`qty rows ${rows.length} < items ${g.truth.lines.length}`);
    for (const L of rows) {
      const last = L.words[L.words.length - 1]!;
      const cell = assignWordsToColumns(L, bands).find((c) => c.words.includes(last));
      if (!cell || cell.band !== 1) problems.push(`row '${L.text}': amount not in the Amount band`);
    }
  }
  return { ok: problems.length === 0, problems };
}
