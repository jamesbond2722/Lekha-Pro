// src/fixtures/templates/t8Copies.ts
// T8: the same invoice three times in one PDF: Original for Recipient, Duplicate for Transporter, Triplicate for Supplier.
import { composeInvoicePage } from '../compose.ts';
import { A4, PageBuilder } from '../render.ts';
import type { TemplateDef } from './types.ts';

const CAPTIONS = ['Original for Recipient', 'Duplicate for Transporter', 'Triplicate for Supplier'];
export const t8: TemplateDef = {
  id: 'T8', name: 'three copies in one PDF', minLines: 2, maxLines: 6,
  styleHints: { fontSize: 9, colGap: 6 },
  specWishes: () => ({ withBuyer: true }),
  render(t, s, rng) {
    const pages = CAPTIONS.map((caption, i) => {
      const pb = new PageBuilder(A4.w, A4.h, rng);
      const r = composeInvoicePage(pb, t, s, { margin: 36, supplierAlign: 'left', metaLayout: 'right', partyLayout: 'stacked', bilingual: false, stretch: true, caption });
      return { page: pb.toPage(i), columns: r.columns };
    });
    return { pages: pages.map((p) => p.page), columns: pages[0]!.columns, copies: 3 };
  },
};
