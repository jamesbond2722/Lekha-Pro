// src/fixtures/specialB.ts
// Coverage group B (tax): UTGST, mixed rates, exempt lines, reverse charge, cess, place of supply, unknown rate, charges, discounts, TCS,
// rate-only and amounts-only layouts, tax-inclusive prices, SEZ, foreign currency.
import type { BillSpec, SpecLine } from './spec.ts';
import { computeBill, divHalfUp } from './spec.ts';
import { buildBill } from './fromSpec.ts';
import { addFootnote, prefixMoney, relabel } from './docOps.ts';
import type { CitySeed } from './random.ts';

import { cityByName, customColumns, firstGood, fromBill, partyIn } from './specialCommon.ts';
import type { ColKey } from './style.ts';
import type { SpecialBuild } from './golden/types.ts';
import type { TaxMode } from '../core/types.ts';

/** Standard column order used by the group B and C builders: tax columns follow the amount column (amount = taxable value). */
export function stdCols(mode: TaxMode, extra: { disc?: boolean; batch?: boolean; mrp?: boolean } = {}): ColKey[] {
  const tax: ColKey[] = mode === 'intra' ? ['gstRate', 'cgstAmt', 'sgstAmt'] : mode === 'inter' ? ['gstRate', 'igstAmt'] : [];
  return ['sno', 'desc', 'hsn', ...(extra.batch ? ['batch' as ColKey] : []), 'qty', 'unit', ...(extra.mrp ? ['mrp' as ColKey] : []), 'rate', ...(extra.disc ? ['disc' as ColKey] : []), 'amount', ...tax];
}
const mapLines = (s: BillSpec, f: (l: SpecLine, i: number) => SpecLine): BillSpec => ({ ...s, lines: s.lines.map(f) });

export function utgst(seed: number): SpecialBuild {
  const ut: CitySeed = { city: 'Chandigarh', stateCode: '04', stateName: 'Chandigarh', pinFirst: 1 };
  const g = firstGood(seed, (s) => buildBill('T1', s, { wishes: { taxMode: 'intra' }, style: (st) => customColumns(st, ['sno', 'desc', 'hsn', 'qty', 'unit', 'rate', 'taxable', 'cgstRate', 'cgstAmt', 'sgstRate', 'sgstAmt', 'amount'], 'both', 'split'),
    spec: (sp, r) => ({ ...sp, supplier: partyIn(r, ut), buyer: partyIn(r, ut), placeOfSupplyStateCode: '04', placeOfSupplyState: 'Chandigarh' }) }), (b) => b.doc.pages[0]!.words.some((w) => w.text === 'SGST'));
  return fromBill(g, 'B3 union territory bill (SGST printed as UTGST)', ['B3'], { doc: relabel(g.doc, 'SGST', 'UTGST'), flags: ['utgst'], note: 'UNVERIFIED: UT tax wording. The UTGST column is the second half of the tax.' });
}
export function mixedRates(seed: number): SpecialBuild {
  const g = buildBill('T2', seed, { lineCount: 6, wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, stdCols('intra'), 'taxableOnly', 'combined'), spec: (s) => mapLines(s, (l, i) => ({ ...l, gstRateBp: [500, 1200, 1800][i % 3] as number })) });
  return fromBill(g, 'B4 three tax rates on one bill', ['B4'], { note: 'Rates 5, 12 and 18 percent. The HSN summary and totals must add up per rate.' });
}
export function exemptLines(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { lineCount: 5, wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, stdCols('intra'), 'taxableOnly', 'combined'), spec: (s) => mapLines(s, (l, i) => ({ ...l, gstRateBp: i % 2 === 0 ? 0 : 1800 })) });
  return fromBill(g, 'B5 nil-rated lines next to taxed lines', ['B5'], { note: 'Lines with 0 percent carry no tax. They must not be dropped.' });
}
export function reverseCharge(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { kind: 'bill_of_supply', taxMode: 'none', withSupplierGstin: false }, spec: (s) => ({ ...s, reverseCharge: true }) });
  return fromBill(g, 'B6 reverse charge Yes, supplier without GSTIN', ['B6', 'E4'], { flags: ['reverse_charge', 'supplier_unregistered', 'no_tax', 'no_input_tax'], outcome: 'needs_attention', acceptable: ['needs_attention', 'ready'], note: 'Tax is payable by us. No input tax from this bill.' });
}
export function cess(seed: number): SpecialBuild {
  const g = buildBill('T2', seed, { lineCount: 4, wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, ['sno', 'desc', 'hsn', 'qty', 'unit', 'rate', 'taxable', 'gstRate', 'cgstAmt', 'sgstAmt', 'amount'], 'both', 'combined'),
    spec: (s) => mapLines(s, (l, i) => (i === 0 ? { ...l, gstRateBp: 2800, cessBp: 1200 } : l)) });
  return fromBill(g, 'B7 compensation cess on one line', ['B7'], { notPrinted: ['lines.cessPaise'], note: 'Cess is only inside the line amount and the total. No cess column is printed.' });
}
export function placeOfSupplyDiffers(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { taxMode: 'inter', wishes: { taxMode: 'inter' }, spec: (s, r) => ({ ...s, supplier: partyIn(r, cityByName('Bengaluru')), buyer: partyIn(r, cityByName('Hubballi')), placeOfSupplyStateCode: '27', placeOfSupplyState: 'Maharashtra' }) });
  return fromBill(g, 'B9 both parties in Karnataka, place of supply Maharashtra (IGST)', ['B9'], { note: 'Tax follows the place of supply, so IGST.' });
}
export function unknownRate(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' }, spec: (s) => mapLines(s, (l, i) => (i === 0 ? { ...l, gstRateBp: 1300 } : l)) });
  return fromBill(g, 'B10 one line printed with a 13 percent rate', ['B10'], { flags: ['unknown_rate'], outcome: 'needs_attention', acceptable: ['needs_attention'], note: '13 percent is not a normal slab. Must be flagged, not corrected silently.' });
}
export function taxedFreight(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' }, spec: (s) => ({ ...s, charges: [{ kind: 'freight', label: 'Freight Charges', amountPaise: 85000, gstRateBp: 1800 }] }) });
  return fromBill(g, 'B11 freight with its own GST', ['B11'], { note: 'The freight is taxable. Sum of line taxes is less than the total tax.' });
}
export function discountBeforeTax(seed: number): SpecialBuild {
  const g = firstGood(seed, (s) => buildBill('T1', s, { lineCount: 5, wishes: { taxMode: 'intra' }, style: (st) => ({ ...customColumns(st, stdCols('intra', { disc: true }), 'taxableOnly', 'combined'), roundOff: true }),
    spec: (sp) => mapLines(sp, (l, i) => ({ ...l, discountBp: [500, 1000, 700][i % 3] as number })) }), (b) => b.truth.totals.roundOff !== 0);
  return fromBill(g, 'B12 line discount before tax, with round-off', ['B12', 'B14'], { note: 'Tax is on the discounted value. Round-off is not zero.' });
}
export function discountAfterTax(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' }, spec: (s) => ({ ...s, charges: [{ kind: 'discount', label: 'Cash Discount', amountPaise: -50000 }] }) });
  return fromBill(g, 'B12 cash discount after tax (negative charge)', ['B12'], { note: 'A negative charge with no tax. It reduces the grand total only.' });
}
export function tcsCharge(seed: number): SpecialBuild {
  const g = buildBill('T2', seed, { wishes: { taxMode: 'intra' }, spec: (s) => {
    const pre = computeBill(s).totals.grandTotal;
    return { ...s, roundOff: false, charges: [{ kind: 'tcs', label: 'TCS @ 0.1%', amountPaise: divHalfUp(pre, 1000) }] };
  }, style: (st) => ({ ...st, roundOff: false }) });
  return fromBill(g, 'B13 TCS added after the tax total', ['B13'], { note: 'TCS is a separate amount, not part of the taxable value.' });
}
export function rateOnly(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, ['sno', 'desc', 'hsn', 'qty', 'unit', 'rate', 'amount', 'gstRate'], 'taxableOnly', 'rateOnly') });
  return fromBill(g, 'B16 tax rate printed, no tax amounts per line', ['B16'], { notPrinted: ['lines.cgstPaise', 'lines.sgstPaise'], note: 'The engine must compute the line tax from the rate.' });
}
export function amountsNoRate(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, ['sno', 'desc', 'hsn', 'qty', 'unit', 'rate', 'amount', 'cgstAmt', 'sgstAmt'], 'taxableOnly', 'combined') });
  return fromBill(g, 'B16 tax amounts printed, no rate column', ['B16'], { notPrinted: ['lines.gstRateBp'], note: 'The engine must work out the rate from the amounts.' });
}
export function inclusiveT1(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra', priceIncludesTax: true }, style: (s) => customColumns(s, ['sno', 'desc', 'hsn', 'qty', 'unit', 'rate', 'amount'], 'totalOnly', 'none') });
  const f = addFootnote(g.doc, 0, 'Rates are inclusive of GST');
  return fromBill(g, 'B15 prices include tax (A4 page)', ['B15'], { doc: f.doc, notPrinted: ['lines.gstRateBp', 'lines.cgstPaise', 'lines.sgstPaise'], note: 'Printed rate already holds the tax. Footnote says so.' });
}
export function sezExport(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { taxMode: 'inter', wishes: { taxMode: 'inter' }, spec: (s) => mapLines(s, (l) => ({ ...l, gstRateBp: 0 })) });
  const f = addFootnote(g.doc, 0, 'SUPPLY TO SEZ UNIT FOR AUTHORISED OPERATIONS UNDER LUT WITHOUT PAYMENT OF IGST');
  return fromBill(g, 'B8 supply to an SEZ unit', ['B8'], { doc: f.doc, flags: ['sez_export'], outcome: 'blocked', acceptable: ['blocked', 'needs_attention'], note: 'Not supported in version 1. Must not be entered as a normal purchase.' });
}
export function foreignCurrency(seed: number): SpecialBuild {
  const g = buildBill('T2', seed, { wishes: { taxMode: 'none', kind: 'bill_of_supply' } });
  return fromBill(g, 'B17 amounts in US dollars', ['B17'], { doc: prefixMoney(g.doc, 'USD', 'separate'), flags: ['foreign_currency'], outcome: 'blocked', acceptable: ['blocked', 'needs_attention'], note: 'Foreign currency is not supported in version 1.' });
}
