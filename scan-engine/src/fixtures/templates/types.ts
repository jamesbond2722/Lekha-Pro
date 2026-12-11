// src/fixtures/templates/types.ts
import type { DocKind, OcrPage, TaxMode } from '../../core/types.ts';
import type { Rng } from '../random.ts';
import type { BillTruth } from '../spec.ts';
import type { BillStyle, ColKey, StyleHints } from '../style.ts';

export type TemplateId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'T8';
export interface RenderResult { pages: OcrPage[]; columns: ColKey[]; copies: number }
export interface SpecWishes {
  taxMode?: TaxMode; kind?: DocKind; withBuyer?: boolean; withShipTo?: boolean; withSupplierGstin?: boolean; priceIncludesTax?: boolean;
}
export interface TemplateDef {
  id: TemplateId; name: string; minLines: number; maxLines: number;
  styleHints: StyleHints;
  specWishes(rng: Rng): SpecWishes;
  render(t: BillTruth, s: BillStyle, rng: Rng): RenderResult;
}
