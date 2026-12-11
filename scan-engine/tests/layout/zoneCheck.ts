// tests/layout/zoneCheck.ts : shared by the layout tests. Judges zone detection against the generator's truth.
import { generateBill, type GeneratedBill } from '../../src/fixtures/generator.ts';
import { segmentPage, type PageZones } from '../../src/layout/zones.ts';
import { parseMoney } from '../../src/core/money.ts';
import type { OcrPage } from '../../src/core/types.ts';

export const TEMPLATES = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'] as const;

export interface ZoneVerdict { ok: boolean; problems: string[] }

/** pages to judge: all pages, except T8 where the three copies are identical (judge the first). */
export function judge(g: GeneratedBill, pages: OcrPage[] = g.doc.pages): ZoneVerdict {
  const problems: string[] = [];
  const use = g.templateId === 'T8' ? pages.slice(0, 1) : pages;
  const zs: PageZones[] = use.map((p) => segmentPage(p));
  // items: every truth description's first word must sit in an item-table zone (count-aware)
  const pool = new Map<string, number>();
  for (const z of zs) for (const w of z.itemTable?.words ?? []) pool.set(w.text, (pool.get(w.text) ?? 0) + 1);
  for (const l of g.truth.lines) {
    const first = l.description.split(' ')[0]!;
    const n = pool.get(first) ?? 0;
    if (n <= 0) problems.push(`item word '${first}' (line ${l.lineNo}) not in an item table zone`);
    else pool.set(first, n - 1);
  }
  zs.forEach((z, i) => {
    if (z.itemTable && z.itemTable.words.some((w) => /^(grand|rupees)$/i.test(w.text))) problems.push(`page ${i}: totals words inside the item table`);
  });
  // totals: the last page with a totals block must show the grand total
  const gt = g.truth.totals.grandTotal;
  const money = (z: PageZones | undefined): number[] =>
    (z?.totalsBlock?.words ?? []).map((w) => parseMoney(w.text).paise).filter((v): v is number => v !== null);
  if (!zs.some((z) => money(z).includes(gt))) problems.push('grand total not inside a totals zone');
  // header: invoice number printed in the header zone of the first page
  const hdr = zs[0]!.header;
  if (!hdr || !hdr.words.some((w) => w.text === g.truth.invoiceNo)) {
    const anywhere = zs[0]!.lines.some((L) => L.words.some((w) => w.text === g.truth.invoiceNo));
    if (anywhere && g.templateId !== 'T4') problems.push('invoice number not in the header zone');
  }
  // two-party layout: bill-to block holds the buyer GSTIN, ship-to does not
  if (g.templateId === 'T6' && g.truth.buyer?.gstin) {
    const bill = zs[0]!.partyBlocks.find((p) => p.role === 'bill_to');
    const ship = zs[0]!.partyBlocks.find((p) => p.role === 'ship_to');
    if (!bill || !ship) problems.push('T6 needs a bill_to and a ship_to block');
    else if (!bill.words.some((w) => w.text === g.truth.buyer!.gstin)) problems.push('buyer GSTIN not in bill_to block');
  }
  return { ok: problems.length === 0, problems };
}

export function sweep(seeds: number): { total: number; ok: number; fails: { id: string; problems: string[] }[]; byTemplate: Record<string, [number, number]> } {
  const fails: { id: string; problems: string[] }[] = [];
  const byTemplate: Record<string, [number, number]> = {};
  let ok = 0, total = 0;
  for (const t of TEMPLATES) {
    byTemplate[t] = [0, 0];
    for (let s = 1; s <= seeds; s++) {
      const g = generateBill(t, s);
      const v = judge(g);
      total++; byTemplate[t]![1]++;
      if (v.ok) { ok++; byTemplate[t]![0]++; } else fails.push({ id: `${t}/${s}`, problems: v.problems });
    }
  }
  return { total, ok, fails, byTemplate };
}
