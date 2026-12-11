// src/fixtures/specialCommon.ts
// Helpers shared by the special-case builders: turn a generated bill into a SpecialBuild, find seeds, make fake parties, auto-tags.
import type { CompanyContext, LedgerRef } from '../core/types.ts';
import { fixtureCompany } from './generator.ts';
import type { GeneratedBill } from './generator.ts';
import { buildBill } from './fromSpec.ts';
import { CITIES, FIRST_NAMES, BUSINESS_WORDS, LEGAL_SUFFIX, STREETS, Rng, hashString } from './random.ts';
import type { CitySeed } from './random.ts';
import { makeValidGstin } from './spec.ts';
import type { BillTruth, SpecParty } from './spec.ts';
import type { TemplateId } from './templates/index.ts';
import type { GoldenTruth, Outcome, SpecialBuild } from './golden/types.ts';

export function singleTruth(t: BillTruth, pageCount: number): GoldenTruth {
  return { invoices: [t], invoicePages: [[0, pageCount - 1]], ignoredPages: [], refusedKind: null };
}
export const NO_INVOICE: Pick<GoldenTruth, 'invoices' | 'invoicePages'> = { invoices: [], invoicePages: [] };

/** A SpecialBuild for one generated bill. Everything can be overridden with `x`. */
export function fromBill(g: GeneratedBill, title: string, tags: string[], x: Partial<SpecialBuild> = {}): SpecialBuild {
  const outcome: Outcome = x.outcome ?? 'ready';
  return {
    doc: g.doc, truth: singleTruth(g.truth, g.pageCount), company: fixtureCompany(g.truth),
    tags: [...autoTags(g), ...tags], title, flags: [], notPrinted: [], note: '', outcome, acceptable: [outcome], ...x,
  };
}

/** First seed (from `start`) whose bill satisfies the test. Deterministic. Throws when none is found in `limit` tries. */
export function findBill(id: TemplateId, ok: (g: GeneratedBill) => boolean, start = 1, limit = 400): GeneratedBill {
  for (let s = start; s < start + limit; s++) { const g = buildBill(id, s); if (ok(g)) return g; }
  throw new RangeError(`no ${id} bill found between seeds ${start} and ${start + limit - 1}`);
}

export function partyIn(rng: Rng, city: CitySeed, withGstin = true): SpecParty {
  const name = `${rng.pick(FIRST_NAMES)} ${rng.pick(BUSINESS_WORDS)}${rng.pick(LEGAL_SUFFIX)}`;
  const gstin = withGstin ? makeValidGstin(city.stateCode, rng.int(1, 2147483647)) : null;
  return {
    name, gstin, pan: gstin ? gstin.slice(2, 12) : null, stateCode: city.stateCode, stateName: city.stateName,
    address: [`No. ${rng.int(1, 480)}, ${rng.pick(STREETS)}`, `${city.city} - ${city.pinFirst}${String(rng.int(0, 99999)).padStart(5, '0')}`],
  };
}
export const cityByName = (name: string): CitySeed => {
  const c = CITIES.find((x) => x.city === name);
  if (!c) throw new RangeError(`unknown fixture city ${name}`);
  return c;
};
export const rngFor = (seed: number, label: string): Rng => new Rng((seed ^ hashString(label)) >>> 0);

export function ledgerFor(p: SpecParty, id: string, extra: Partial<LedgerRef> = {}): LedgerRef {
  return { id, name: p.name, groupName: 'Sundry Creditors', ...(p.gstin ? { gstin: p.gstin } : {}), ...(p.pan ? { pan: p.pan } : {}), ...(p.stateCode ? { stateCode: p.stateCode } : {}), ...extra };
}
export function withCompany(c: CompanyContext, patch: Partial<CompanyContext>): CompanyContext { return { ...c, ...patch }; }

/** Coverage IDs that can be read from the bill itself. Builders add the IDs the bill cannot show by itself. */
export function autoTags(g: GeneratedBill): string[] {
  const t = g.truth, s = g.style, pc = g.printedColumns, tags = new Set<string>(['F1']);
  const kindTag: Partial<Record<string, string>> = { tax_invoice: 'A1', bill_of_supply: 'A2', credit_note: 'A3', debit_note: 'A4', expense_receipt: 'A6' };
  const k = kindTag[t.kind]; if (k) tags.add(k);
  if (t.taxMode === 'intra') tags.add('B1'); if (t.taxMode === 'inter') tags.add('B2');
  const rates = new Set(t.lines.filter((l) => l.gstRateBp > 0).map((l) => l.gstRateBp));
  if (rates.size >= 2) tags.add('B4');
  if (t.taxMode !== 'none' && t.lines.some((l) => l.gstRateBp === 0)) tags.add('B5');
  if (t.reverseCharge) tags.add('B6');
  if (t.totals.cess !== 0) tags.add('B7');
  if (t.placeOfSupplyStateCode && t.supplier.stateCode && t.placeOfSupplyStateCode !== t.supplier.stateCode) tags.add('B9');
  if (t.charges.some((c) => c.gstRateBp)) tags.add('B11');
  if (t.lines.some((l) => l.discountPaise !== 0)) tags.add('B12');
  if (t.charges.some((c) => c.kind === 'tcs')) tags.add('B13');
  if (t.roundOffOn && t.totals.roundOff !== 0) tags.add('B14');
  if (t.priceIncludesTax) tags.add('B15');
  if (t.taxMode !== 'none' && pc.includes('gstRate') && !pc.some((c) => c === 'cgstAmt' || c === 'igstAmt')) tags.add('B16');
  if (t.lines.some((l) => l.qtyMilli % 1000 !== 0)) tags.add('C5');
  if (pc.includes('batch')) tags.add('C6');
  if (!pc.includes('hsn') || !pc.includes('unit')) tags.add('C12');
  if (pc.includes('rate') && pc.includes('qty') && pc.indexOf('rate') < pc.indexOf('qty')) tags.add('C13');
  if (s.joinUnit && !pc.includes('unit') && t.lines.some((l) => l.unit)) tags.add('C14');
  if (new Set(t.lines.map((l) => (l.hsn ?? '').length)).size >= 2) tags.add('C3');
  if (s.numberFormat === 'plain') tags.add('D2');
  else if (t.totals.grandTotal >= 10000000) tags.add('D1');
  if (s.totalsPrefix !== '') tags.add('D3');
  if (s.showWords && t.totals.grandTotalWords !== '') tags.add('D8');
  if (s.dateFormat !== 'iso') tags.add('D9');
  if (!/^[0-9]+$/.test(t.invoiceNo)) tags.add('D10');
  if (t.supplier.gstin && t.buyer?.gstin) tags.add('E1');
  if (t.shipTo) tags.add('E3');
  const byTemplate: Record<string, string[]> = { T2: ['F7'], T3: ['F10'], T4: ['F9'], T5: ['D13'], T6: ['F12'], T7: ['A11', 'F13', 'C11'], T8: ['A9'] };
  for (const x of byTemplate[g.templateId] ?? []) tags.add(x);
  return [...tags];
}

/** Gives a spec a chosen buyer (the company the bill is for) and draws a new supplier so the tax mode still fits the two state codes. */
export function retarget(spec: import('./spec.ts').BillSpec, buyer: SpecParty, rng: Rng): import('./spec.ts').BillSpec {
  const same = CITIES.filter((c) => c.stateCode === buyer.stateCode), other = CITIES.filter((c) => c.stateCode !== buyer.stateCode);
  const city = spec.taxMode === 'inter' ? rng.pick(other) : rng.pick(same.length ? same : CITIES);
  const supplier = partyIn(rng, city, spec.supplier.gstin !== null);
  return { ...spec, buyer, supplier, shipTo: null, placeOfSupplyStateCode: buyer.stateCode, placeOfSupplyState: buyer.stateName };
}

import type { AmountMode, BillStyle, ColKey, TaxLayout } from './style.ts';
import { COL_LABELS } from './style.ts';
/** A style with exactly these columns (labels filled in from the first wording), no HSN summary, no joined unit. */
export function customColumns(s: BillStyle, cols: ColKey[], amountMode: AmountMode, taxLayout: TaxLayout): BillStyle {
  const colLabels = { ...s.colLabels };
  for (const c of cols) if (!colLabels[c]) colLabels[c] = COL_LABELS[c][0] as string;
  return { ...s, columns: cols, colLabels, amountMode, taxLayout, showHsnSummary: false, joinUnit: false, discShows: cols.includes('disc') ? 'pct' : s.discShows };
}
/** Tries seeds seed, seed+1 ... until `ok` accepts the made value. Deterministic. */
export function firstGood<T>(seed: number, make: (s: number) => T, ok: (t: T) => boolean, limit = 120): T {
  for (let s = seed; s < seed + limit; s++) { const v = make(s); if (ok(v)) return v; }
  throw new RangeError(`firstGood: nothing found from seed ${seed}`);
}
