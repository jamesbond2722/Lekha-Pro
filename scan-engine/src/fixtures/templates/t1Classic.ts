// src/fixtures/templates/t1Classic.ts
// T1: classic ruled-style table, A4 portrait. Supplier at left, invoice details at right, HSN summary at the bottom.
import { composeInvoicePage } from '../compose.ts';
import { A4, PageBuilder } from '../render.ts';
import type { TemplateDef } from './types.ts';

export const t1: TemplateDef = {
  id: 'T1', name: 'classic ruled table, A4 portrait', minLines: 3, maxLines: 9,
  styleHints: { fontSize: 9, colGap: 6 },
  specWishes: () => ({ withBuyer: true }),
  render(t, s, rng) {
    const pb = new PageBuilder(A4.w, A4.h, rng);
    const r = composeInvoicePage(pb, t, s, { margin: 36, supplierAlign: 'left', metaLayout: 'right', partyLayout: 'stacked', bilingual: false, stretch: true });
    return { pages: [pb.toPage(0)], columns: r.columns, copies: 1 };
  },
};
