// src/fixtures/fromSpec.ts
// Like generateBill, but a caller can change the spec and the style before the bill is drawn.
// Used by the special-case builders (reverse charge, cess, free goods ...). Same retry rule as generateBill: a bill that does not fit its page is retried with 2 fewer lines.
import type { OcrDocument, TaxMode } from '../core/types.ts';
import { Rng, THEMES, hashString } from './random.ts';
import type { Theme } from './random.ts';
import { FIXTURE_FY_END, FIXTURE_FY_START, FIXTURE_TODAY, makeRandomSpec } from './randomSpec.ts';
import { computeBill } from './spec.ts';
import type { BillSpec } from './spec.ts';
import { pickStyle } from './style.ts';
import type { BillStyle } from './style.ts';
import { TEMPLATES } from './templates/index.ts';
import type { SpecWishes, TemplateId } from './templates/index.ts';
import type { GeneratedBill } from './generator.ts';

export { FIXTURE_FY_END, FIXTURE_FY_START, FIXTURE_TODAY };
export interface BuildOptions {
  theme?: Theme; lineCount?: number; taxMode?: TaxMode; wishes?: SpecWishes;
  /** Change the drawn spec. It runs again on every retry, so write it for any line count. */
  spec?: (spec: BillSpec, rng: Rng) => BillSpec;
  /** Change the drawn style (column set, number format ...). */
  style?: (style: BillStyle, rng: Rng) => BillStyle;
}

function inside(doc: OcrDocument, tol: number): boolean {
  return doc.pages.every((p) => p.words.every((w) => w.x >= -tol && w.y >= -tol && w.x + w.w <= p.width + tol && w.y + w.h <= p.height + tol));
}

export function buildBill(templateId: TemplateId, seed: number, o: BuildOptions = {}): GeneratedBill {
  const tpl = TEMPLATES[templateId];
  if (!tpl) throw new RangeError(`unknown template ${String(templateId)}`);
  const base = new Rng((seed ^ hashString(templateId)) >>> 0);
  const wishes: SpecWishes = { ...tpl.specWishes(base.fork('wishes')), ...(o.wishes ?? {}) };
  const taxMode: TaxMode = o.taxMode ?? wishes.taxMode ?? (base.chance(0.7) ? 'intra' : 'inter');
  const theme = o.theme ?? base.pick(THEMES);
  let style = pickStyle(base.fork('style'), taxMode, { ...tpl.styleHints, hasBatch: theme === 'pharma' });
  if (o.style) style = o.style(style, new Rng((seed ^ hashString('styleMut' + templateId)) >>> 0));
  let lineCount = o.lineCount ?? tpl.minLines + base.int(0, tpl.maxLines - tpl.minLines);

  for (let attempt = 0; ; attempt++) {
    const specRng = new Rng((seed ^ hashString('spec' + templateId)) >>> 0);
    let spec = makeRandomSpec(specRng, {
      taxMode, roundOff: style.roundOff, lineCount, theme, withCharges: true,
      allowDiscount: style.columns.includes('disc') && attempt < 3,
      ...(wishes.kind ? { kind: wishes.kind } : {}), ...(wishes.withBuyer !== undefined ? { withBuyer: wishes.withBuyer } : {}),
      ...(wishes.withShipTo ? { withShipTo: true } : {}), ...(wishes.withSupplierGstin !== undefined ? { withSupplierGstin: wishes.withSupplierGstin } : {}),
      ...(wishes.priceIncludesTax ? { priceIncludesTax: true } : {}),
    });
    if (o.spec) spec = o.spec(spec, new Rng((seed ^ hashString('specMut' + templateId)) >>> 0));
    const truth = computeBill(spec);
    const res = tpl.render(truth, style, new Rng((seed ^ hashString('draw' + templateId)) >>> 0));
    const discountHidden = truth.lines.some((l) => l.discountPaise !== 0) && !res.columns.includes('disc');
    const doc: OcrDocument = {
      id: `gen-${templateId}-${seed}`, fileName: `${templateId}-${seed}.pdf`,
      fileHash: 'fake' + hashString(`${templateId}:${seed}:${attempt}:${truth.invoiceNo}`).toString(16).padStart(8, '0'),
      source: 'pdf-text', pages: res.pages,
    };
    if (inside(doc, 0.5) && !discountHidden) {
      return { templateId, seed, doc, truth, style, printedColumns: res.columns, copies: res.copies, pageCount: res.pages.length };
    }
    if (attempt >= 8) throw new RangeError(`cannot fit ${templateId} seed ${seed}`);
    lineCount = Math.max(1, lineCount - 2);
  }
}
