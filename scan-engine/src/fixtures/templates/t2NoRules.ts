// src/fixtures/templates/t2NoRules.ts
// T2: table without ruling lines and tight columns. Centred supplier name, details on one row, small type.
import { composeInvoicePage } from '../compose.ts';
import { A4, PageBuilder } from '../render.ts';
import type { TemplateDef } from './types.ts';

export const t2: TemplateDef = {
  id: 'T2', name: 'no ruling lines, tight columns', minLines: 3, maxLines: 10,
  styleHints: { fontSize: 8, colGap: 3, keepSno: false },
  specWishes: () => ({ withBuyer: true }),
  render(t, s, rng) {
    const pb = new PageBuilder(A4.w, A4.h, rng);
    const r = composeInvoicePage(pb, t, s, { margin: 28, supplierAlign: 'center', metaLayout: 'inline', partyLayout: 'stacked', bilingual: false, stretch: false });
    return { pages: [pb.toPage(0)], columns: r.columns, copies: 1 };
  },
};
