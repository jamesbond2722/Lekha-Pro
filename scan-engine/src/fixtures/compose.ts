// src/fixtures/compose.ts
// One configurable single-page invoice. T1, T2, T3, T5, T6 and T8 are thin wrappers around this.
import type { BillTruth } from './spec.ts';
import type { BillStyle, ColKey } from './style.ts';
import { drawFooter, drawMeta, drawParty, drawSupplier, metaLabelWidth, metaRows, titleFor } from './blocks.ts';
import { drawRow, drawTableHeader, layoutTable } from './columns.ts';
import { drawHsnSummary, drawTotals, drawWords } from './totalsBlock.ts';
import { PageBuilder, PITCH, measure } from './render.ts';

export interface PageOpts {
  margin: number; supplierAlign: 'left' | 'center'; metaLayout: 'right' | 'inline'; partyLayout: 'stacked' | 'side';
  bilingual: boolean; stretch: boolean; caption?: string;
}
export interface ComposeResult { y: number; columns: ColKey[] }

export function composeInvoicePage(pb: PageBuilder, t: BillTruth, s: BillStyle, o: PageOpts): ComposeResult {
  const fs = s.fontSize, m = o.margin, cw = pb.width - 2 * m;
  let y = m;
  if (o.caption) { pb.text(m + cw, y, o.caption, { size: fs - 1, align: 'right' }); y += fs * PITCH; }
  pb.text(m + cw / 2, y, titleFor(t, s), { size: fs + 3, align: 'center' }); y += (fs + 3) * PITCH + 2;

  // supplier + invoice details
  const rows = metaRows(t, s, o.bilingual);
  let yAfterTop: number;
  if (o.metaLayout === 'right') {
    const supW = cw * 0.55;
    const ySup = drawSupplier(pb, t, s, m, y, supW, o.supplierAlign === 'center' ? 'left' : o.supplierAlign, o.bilingual);
    const mx = m + cw * 0.6, labelW = metaLabelWidth(rows, s, measure);
    const yMeta = drawMeta(pb, rows, s, mx, y, Math.min(labelW, cw * 0.4 - 60));
    yAfterTop = Math.max(ySup, yMeta);
  } else {
    const ySup = drawSupplier(pb, t, s, m, y, cw, o.supplierAlign, o.bilingual);
    let cy = ySup + 3;
    for (let i = 0; i < rows.length; i += 2) {
      const a = rows[i]!, b = rows[i + 1];
      pb.text(m, cy, `${a.label}: ${a.value}`, { size: fs });
      if (b) pb.text(m + cw / 2, cy, `${b.label}: ${b.value}`, { size: fs });
      cy += fs * PITCH;
    }
    yAfterTop = cy;
  }
  y = yAfterTop + 6;

  // parties
  if (t.buyer) {
    const half = cw / 2 - 10;
    if (o.partyLayout === 'side') {
      const a = drawParty(pb, s.labels.billTo, t.buyer, s, m, y, half);
      const b = t.shipTo ? drawParty(pb, s.labels.shipTo, t.shipTo, s, m + cw / 2, y, half) : y;
      y = Math.max(a, b);
    } else {
      y = drawParty(pb, s.labels.billTo, t.buyer, s, m, y, cw * 0.6);
      if (t.shipTo) y = drawParty(pb, s.labels.shipTo, t.shipTo, s, m, y + 2, cw * 0.6);
    }
    y += 6;
  }

  // item table
  const L = layoutTable(s, t, t.lines, m, cw, { stretch: o.stretch, bilingual: o.bilingual });
  y = drawTableHeader(pb, L, y);
  for (const l of t.lines) y = drawRow(pb, L, l, s, t, y);
  y += 4;

  // totals (right), words (left), HSN summary, footer
  const yT = drawTotals(pb, t, s, m + cw * 0.62, m + cw, y);
  const yW = drawWords(pb, t, s, m, y, cw * 0.56);
  y = Math.max(yT, yW) + 8;
  if (s.showHsnSummary) y = drawHsnSummary(pb, t, s, m, y, cw) + 8;
  y = drawFooter(pb, t, s, m, y + 4, cw);
  return { y, columns: L.keys };
}
