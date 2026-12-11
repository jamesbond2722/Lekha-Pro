// src/fixtures/templates/t6TwoParty.ts
// T6: two-column party block. Bill To on the left, Ship To on the right (always present, sometimes different).
import { composeInvoicePage } from '../compose.ts';
import { A4, PageBuilder } from '../render.ts';
import type { TemplateDef } from './types.ts';

export const t6: TemplateDef = {
  id: 'T6', name: 'two-column party block', minLines: 3, maxLines: 8,
  styleHints: { fontSize: 9, colGap: 6 },
  specWishes: () => ({ withBuyer: true, withShipTo: true }),
  render(t, s, rng) {
    const pb = new PageBuilder(A4.w, A4.h, rng);
    const r = composeInvoicePage(pb, t, s, { margin: 34, supplierAlign: 'left', metaLayout: 'right', partyLayout: 'side', bilingual: false, stretch: true });
    return { pages: [pb.toPage(0)], columns: r.columns, copies: 1 };
  },
};
