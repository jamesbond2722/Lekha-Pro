// src/fixtures/templates/t3Landscape.ts
// T3: landscape A4. Wide table, few rows, no HSN summary.
import { composeInvoicePage } from '../compose.ts';
import { A4_LANDSCAPE, PageBuilder } from '../render.ts';
import type { TemplateDef } from './types.ts';

export const t3: TemplateDef = {
  id: 'T3', name: 'landscape A4', minLines: 2, maxLines: 5,
  styleHints: { fontSize: 9, colGap: 8, noHsnSummary: true },
  specWishes: () => ({ withBuyer: true }),
  render(t, s, rng) {
    const pb = new PageBuilder(A4_LANDSCAPE.w, A4_LANDSCAPE.h, rng);
    const r = composeInvoicePage(pb, t, s, { margin: 30, supplierAlign: 'left', metaLayout: 'right', partyLayout: 'side', bilingual: false, stretch: true });
    return { pages: [pb.toPage(0)], columns: r.columns, copies: 1 };
  },
};
