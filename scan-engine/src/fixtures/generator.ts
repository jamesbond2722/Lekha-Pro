// src/fixtures/generator.ts
// generateBill(templateId, seed) -> { doc, truth, ... }. Same arguments always give the same result.
import type { CompanyContext, OcrDocument, TaxMode } from '../core/types.ts';
import { Rng, THEMES, hashString } from './random.ts';
import { FIXTURE_FY_END, FIXTURE_FY_START, FIXTURE_TODAY, makeRandomSpec } from './randomSpec.ts';
import { computeBill } from './spec.ts';
import type { BillTruth } from './spec.ts';
import { pickStyle } from './style.ts';
import type { BillStyle, ColKey } from './style.ts';
import { TEMPLATES } from './templates/index.ts';
import type { TemplateId } from './templates/index.ts';

export interface GeneratedBill {
  templateId: TemplateId; seed: number; doc: OcrDocument; truth: BillTruth; style: BillStyle;
  /** Columns that were really printed (a narrow page can drop optional ones). */
  printedColumns: ColKey[]; copies: number; pageCount: number;
}

function inside(doc: OcrDocument, tol: number): boolean {
  return doc.pages.every((p) => p.words.every((w) => w.x >= -tol && w.y >= -tol && w.x + w.w <= p.width + tol && w.y + w.h <= p.height + tol));
}

export function generateBill(templateId: TemplateId, seed: number): GeneratedBill {
  const tpl = TEMPLATES[templateId];
  if (!tpl) throw new RangeError(`unknown template ${String(templateId)}`);
  const base = new Rng((seed ^ hashString(templateId)) >>> 0);
  const wishes = tpl.specWishes(base.fork('wishes'));
  const taxMode: TaxMode = wishes.taxMode ?? (base.chance(0.7) ? 'intra' : 'inter');
  const theme = base.pick(THEMES);
  const style = pickStyle(base.fork('style'), taxMode, { ...tpl.styleHints, hasBatch: theme === 'pharma' });
  let lineCount = tpl.minLines + base.int(0, tpl.maxLines - tpl.minLines);

  // If the bill does not fit its page, retry with fewer lines (deterministic). After 3 tries, also switch discounts off.
  for (let attempt = 0; ; attempt++) {
    const specRng = new Rng((seed ^ hashString('spec' + templateId)) >>> 0);
    const spec = makeRandomSpec(specRng, {
      taxMode, roundOff: style.roundOff, lineCount, theme, withCharges: true,
      allowDiscount: style.columns.includes('disc') && attempt < 3,
      ...(wishes.kind ? { kind: wishes.kind } : {}), ...(wishes.withBuyer !== undefined ? { withBuyer: wishes.withBuyer } : {}),
      ...(wishes.withShipTo ? { withShipTo: true } : {}), ...(wishes.withSupplierGstin !== undefined ? { withSupplierGstin: wishes.withSupplierGstin } : {}),
      ...(wishes.priceIncludesTax ? { priceIncludesTax: true } : {}),
    });
    const truth = computeBill(spec);
    const res = tpl.render(truth, style, new Rng((seed ^ hashString('draw' + templateId)) >>> 0));
    const discountHidden = truth.lines.some((l) => l.discountPaise !== 0) && !res.columns.includes('disc');
    const doc: OcrDocument = {
      id: `gen-${templateId}-${seed}`, fileName: `${templateId}-${seed}.pdf`,
      fileHash: 'fake' + hashString(`${templateId}:${seed}`).toString(16).padStart(8, '0'),
      source: 'pdf-text', pages: res.pages,
    };
    if (inside(doc, 0.5) && !discountHidden) {
      return { templateId, seed, doc, truth, style, printedColumns: res.columns, copies: res.copies, pageCount: res.pages.length };
    }
    if (attempt >= 8) throw new RangeError(`cannot fit ${templateId} seed ${seed}`);
    lineCount = Math.max(1, lineCount - 2);
  }
}

/** The company the fake bill was addressed to, in the shape later sessions need. */
export function fixtureCompany(truth: BillTruth): CompanyContext {
  const b = truth.buyer;
  return {
    name: b ? b.name : 'Fixture Buyer Pvt Ltd', ...(b && b.gstin ? { gstin: b.gstin } : {}), ...(b && b.stateCode ? { stateCode: b.stateCode } : {}),
    fyStart: FIXTURE_FY_START, fyEnd: FIXTURE_FY_END, ledgers: [], items: [], knownInvoices: [], templates: [], today: FIXTURE_TODAY,
  };
}
