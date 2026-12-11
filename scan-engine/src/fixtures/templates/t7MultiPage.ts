// src/fixtures/templates/t7MultiPage.ts
// T7: one invoice over several pages. Supplier header, invoice number and footer repeat on every page,
// the item table heading repeats, rows end with 'Carried forward' and resume with 'Brought forward'. Totals only on the last page.
import { drawFooter, drawMeta, drawParty, drawSupplier, metaLabelWidth, metaRows, titleFor } from '../blocks.ts';
import { descWrap, drawNoteRow, drawRow, drawTableHeader, layoutTable, rowHeight } from '../columns.ts';
import type { TableLayout } from '../columns.ts';
import { fmtMoney } from '../format.ts';
import { A4, PITCH, PageBuilder, measure } from '../render.ts';
import type { Rng } from '../random.ts';
import type { BillStyle } from '../style.ts';
import type { BillTruth, TruthLine } from '../spec.ts';
import { drawHsnSummary, drawTotals, drawWords } from '../totalsBlock.ts';
import type { TemplateDef } from './types.ts';

const M = 36, CW = A4.w - 2 * M;
const FOOT = 40;        // repeated page footer
const CARRY = 24;       // room reserved for the carried-forward row

function pageHeader(pb: PageBuilder, t: BillTruth, s: BillStyle, k: number, n: number | '?', first: boolean): number {
  const fs = s.fontSize;
  pb.text(M, M, titleFor(t, s), { size: fs + 2 });
  pb.text(M + CW, M, `Page ${k} of ${n}`, { size: fs, align: 'right' });
  const ySup = drawSupplier(pb, t, s, M, M + (fs + 2) * PITCH, CW * 0.55);
  const rows = metaRows(t, s).slice(0, first ? 4 : 2);
  const yMeta = drawMeta(pb, rows, s, M + CW * 0.6, M + (fs + 2) * PITCH, Math.min(metaLabelWidth(rows, s, measure), CW * 0.4 - 60));
  let y = Math.max(ySup, yMeta) + 6;
  if (first && t.buyer) { y = drawParty(pb, s.labels.billTo, t.buyer, s, M, y, CW * 0.6) + 6; }
  return y;
}
function pageFooter(pb: PageBuilder, t: BillTruth, s: BillStyle, k: number, n: number): void {
  const fs = s.fontSize - 1, y = A4.h - M - FOOT + 18;
  pb.text(M, y, `Registered Office: ${t.supplier.address.join(', ')}`, { size: fs });
  pb.text(M, y + fs * PITCH, 'This is a computer generated invoice', { size: fs });
  pb.text(M + CW, y + fs * PITCH, `Page ${k} of ${n}`, { size: fs, align: 'right' });
}
const printedAmount = (l: TruthLine, s: BillStyle): number => (s.amountMode === 'taxableOnly' ? l.taxableValuePaise : l.amountPaise);

/** Height of everything under the table on the last page (totals, words, HSN summary, bank details), measured by drawing it once. */
function tailHeight(t: BillTruth, s: BillStyle, rng: Rng): number {
  const p = new PageBuilder(A4.w, A4.h, rng, false);
  let y = 4;
  const yT = drawTotals(p, t, s, M + CW * 0.62, M + CW, y), yW = drawWords(p, t, s, M, y, CW * 0.56);
  y = Math.max(yT, yW) + 8;
  if (s.showHsnSummary) y = drawHsnSummary(p, t, s, M, y, CW) + 8;
  return drawFooter(p, t, s, M, y + 4, CW) + 6;
}

/** Splits the lines into pages. Page 1 and later pages have different header heights, so each is measured by drawing it once. */
function paginate(t: BillTruth, s: BillStyle, L: TableLayout, rng: Rng): TruthLine[][] {
  const probe = (first: boolean): number => { const p = new PageBuilder(A4.w, A4.h, rng, false); return drawTableHeader(p, L, pageHeader(p, t, s, 1, '?', first)); };
  const tail = tailHeight(t, s, rng);
  const heights = t.lines.map((l) => rowHeight(L, descWrap(L, l.description).length));
  const pages: TruthLine[][] = [];
  let i = 0;
  while (i < t.lines.length) {
    const start = probe(pages.length === 0) + (pages.length === 0 ? 0 : rowHeight(L, 1));
    const lastLimit = A4.h - M - FOOT - tail, midLimit = A4.h - M - FOOT - CARRY;
    let y = start, j = i;
    while (j < t.lines.length && y + (heights[j] as number) <= lastLimit) { y += heights[j] as number; j++; }
    if (j < t.lines.length) {
      // The rest does not fit with the totals. Fill this page up to the carried-forward limit, but always leave at least
      // one row for a final page, otherwise the totals would have no room.
      y = start; j = i;
      while (j < t.lines.length && y + (heights[j] as number) <= midLimit) { y += heights[j] as number; j++; }
      if (j === t.lines.length) j = t.lines.length - 1;
      if (j === i && (pages.length === 0 || pages[pages.length - 1]!.length === 0)) j = i + 1; // always make progress
    }
    pages.push(t.lines.slice(i, j));
    i = j;
  }
  return pages;
}

export const t7: TemplateDef = {
  id: 'T7', name: 'multi-page with repeated header and footer', minLines: 30, maxLines: 44,
  styleHints: { fontSize: 9, colGap: 6, noHsnSummary: false },
  specWishes: () => ({ withBuyer: true }),
  render(t, s, rng) {
    const L = layoutTable(s, t, t.lines, M, CW, { stretch: true, extraTexts: ['Carried forward', 'Brought forward'] });
    const groups = paginate(t, s, L, rng);
    const n = groups.length;
    let running = 0;
    const pages = groups.map((g, idx) => {
      const pb = new PageBuilder(A4.w, A4.h, rng);
      let y = drawTableHeader(pb, L, pageHeader(pb, t, s, idx + 1, n, idx === 0));
      if (idx > 0) y = drawNoteRow(pb, L, y, 'Brought forward', fmtMoney(running, s.numberFormat));
      for (const l of g) { y = drawRow(pb, L, l, s, t, y); running += printedAmount(l, s); }
      if (idx < n - 1) drawNoteRow(pb, L, y, 'Carried forward', fmtMoney(running, s.numberFormat));
      else {
        y += 4;
        const yT = drawTotals(pb, t, s, M + CW * 0.62, M + CW, y);
        const yW = drawWords(pb, t, s, M, y, CW * 0.56);
        y = Math.max(yT, yW) + 8;
        if (s.showHsnSummary) y = drawHsnSummary(pb, t, s, M, y, CW) + 8;
        drawFooter(pb, t, s, M, y + 4, CW);
      }
      pageFooter(pb, t, s, idx + 1, n);
      return pb.toPage(idx);
    });
    return { pages, columns: L.keys, copies: 1 };
  },
};
