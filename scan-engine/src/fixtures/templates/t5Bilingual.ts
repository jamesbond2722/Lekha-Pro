// src/fixtures/templates/t5Bilingual.ts
// T5: bilingual bill. English plus Hindi (Devanagari) in the header line, the labels and the column headings.
import { composeInvoicePage } from '../compose.ts';
import { A4, PageBuilder } from '../render.ts';
import type { TemplateDef } from './types.ts';

export const t5: TemplateDef = {
  id: 'T5', name: 'bilingual header and labels', minLines: 3, maxLines: 7,
  styleHints: { fontSize: 8, colGap: 5 },
  specWishes: () => ({ withBuyer: true }),
  render(t, s, rng) {
    const pb = new PageBuilder(A4.w, A4.h, rng);
    const r = composeInvoicePage(pb, t, s, { margin: 32, supplierAlign: 'left', metaLayout: 'right', partyLayout: 'stacked', bilingual: true, stretch: true });
    return { pages: [pb.toPage(0)], columns: r.columns, copies: 1 };
  },
};
