// src/fixtures/templates/t4Thermal.ts
// T4: thermal narrow receipt (80 mm = 226 pt wide), one column. Two variants chosen by the seed:
//   with GSTIN    -> tax invoice, prices include tax (B15), no buyer block
//   without GSTIN -> expense receipt, no tax shown (A6)
import { drawSupplier, metaRows, titleFor } from '../blocks.ts';
import { fmtMoney, fmtQty } from '../format.ts';
import { PITCH, PageBuilder, wrapText } from '../render.ts';
import { totalRows } from '../totalsBlock.ts';
import type { TemplateDef } from './types.ts';

const W = 226, M = 8;
export const t4: TemplateDef = {
  id: 'T4', name: 'thermal narrow receipt', minLines: 2, maxLines: 12,
  styleHints: { fontSize: 8, colGap: 4, noHsnSummary: true },
  specWishes(rng) {
    return rng.chance(0.5)
      ? { withBuyer: false, withSupplierGstin: true, taxMode: 'intra', priceIncludesTax: true }
      : { withBuyer: false, withSupplierGstin: false, taxMode: 'none', kind: 'expense_receipt' };
  },
  render(t, s, rng) {
    const pb = new PageBuilder(W, 6000, rng), fs = s.fontSize, cw = W - 2 * M, nf = s.numberFormat;
    let y = drawSupplier(pb, t, s, M, M, cw, 'center');
    pb.text(M + cw / 2, y, titleFor(t, s), { size: fs + 1, align: 'center' }); y += (fs + 1) * PITCH;
    for (const r of metaRows(t, s).slice(0, 2)) { pb.text(M, y, `${r.label}: ${r.value}`, { size: fs }); y += fs * PITCH; }
    const dashes = '-'.repeat(Math.floor(cw / (fs * 0.52)) - 1);
    pb.text(M, y, dashes, { size: fs }); y += fs * PITCH;
    pb.text(M, y, 'Item', { size: fs }); pb.text(M + cw, y, 'Amount', { size: fs, align: 'right' }); y += fs * PITCH;
    for (const l of t.lines) {
      y = pb.block(M, y, wrapText(l.description, cw, fs), { size: fs });
      const qr = `${fmtQty(l.qtyMilli, false)}${l.unit ? ' ' + l.unit : ''} x ${fmtMoney(l.ratePaise, nf)}`;
      pb.text(M, y, qr, { size: fs });
      pb.text(M + cw, y, fmtMoney(l.amountPaise, nf), { size: fs, align: 'right' });
      y += fs * PITCH + 2;
    }
    pb.text(M, y, dashes, { size: fs }); y += fs * PITCH;
    const rows = totalRows(t, s);
    rows.forEach((r, i) => {
      const last = i === rows.length - 1, size = last ? fs + 2 : fs;
      pb.text(M, y, r.label, { size }); pb.text(M + cw, y, r.value, { size, align: 'right' }); y += size * PITCH;
    });
    y += fs;
    pb.text(M + cw / 2, y, 'Thank you. Visit again', { size: fs, align: 'center' }); y += fs * PITCH;
    return { pages: [pb.toPage(0, Math.ceil(y + M))], columns: [], copies: 1 };
  },
};
