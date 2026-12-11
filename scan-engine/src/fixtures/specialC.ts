// src/fixtures/specialC.ts
// Coverage group C (items): long descriptions, numbers inside descriptions, HSN lengths, units, fractional quantities, batch and MRP,
// serial numbers, free goods, negative lines, services, 200-line bills, item aliases.
import type { BillSpec, SpecLine } from './spec.ts';
import { UNIT_NAMES } from './random.ts';
import { buildBill } from './fromSpec.ts';
import type { BuildOptions } from './fromSpec.ts';
import { autoTags, customColumns, findBill, fromBill, withCompany } from './specialCommon.ts';
import { stdCols } from './specialB.ts';
import type { SpecialBuild } from './golden/types.ts';
import type { TemplateId } from './templates/index.ts';

const mapLines = (s: BillSpec, f: (l: SpecLine, i: number) => SpecLine): BillSpec => ({ ...s, lines: s.lines.map(f) });
type Mut = (l: SpecLine, i: number) => SpecLine;
/** An intra-state bill with the standard columns and every line changed by `f`. */
function itemBill(id: TemplateId, seed: number, f: Mut, o: BuildOptions = {}, cols: Parameters<typeof stdCols>[1] = {}) {
  return buildBill(id, seed, { wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, stdCols('intra', cols), 'taxableOnly', 'combined'), spec: (s) => mapLines(s, f), ...o });
}

export function longDescription(seed: number): SpecialBuild {
  const tail = ' - heavy duty galvanised, ISI marked, supplied with test certificate, as per approved sample dated last month and your purchase order';
  const g = itemBill('T1', seed, (l, i) => (i % 2 === 0 ? { ...l, description: l.description + tail } : l));
  return fromBill(g, 'C1 descriptions that wrap over 2 to 3 rows', ['C1'], { note: 'The wrapped rows belong to the same line.' });
}
export function qtyLikeNumbers(seed: number): SpecialBuild {
  const g = itemBill('T2', seed, (l, i) => ({ ...l, description: [`${l.description} 40 mm 6 mtr`, `${l.description} 12 x 100`, `${l.description} 2 in 1`][i % 3] as string }));
  return fromBill(g, 'C2 numbers inside descriptions that look like quantities', ['C2'], { note: 'Numbers in the description are not the quantity.' });
}
export function hsnAndUnits(seed: number): SpecialBuild {
  const g = itemBill('T1', seed, (l, i) => ({ ...l, hsn: ['7318', '392310', '73181500', '8481'][i % 4] as string, unit: l.unit === null ? null : (UNIT_NAMES[i % UNIT_NAMES.length] as string) }), { lineCount: 6 });
  return fromBill(g, 'C3 HSN of 4, 6 and 8 digits, C4 seven different units', ['C3', 'C4']);
}
export function missingHsn(seed: number): SpecialBuild {
  const g = itemBill('T2', seed, (l, i) => (i === 1 ? { ...l, hsn: null } : l));
  return fromBill(g, 'C3 one line has no HSN', ['C3'], { flags: ['hsn_missing'], outcome: 'needs_attention', acceptable: ['needs_attention', 'ready'], note: 'A blank HSN stays blank. The engine may flag it.' });
}
export function fractionalQty(seed: number): SpecialBuild {
  const g = itemBill('T1', seed, (l, i) => ({ ...l, qtyMilli: [2500, 12750, 333, 100][i % 4] as number, unit: l.unit ?? 'KG' }), { style: (s) => ({ ...customColumns(s, stdCols('intra'), 'taxableOnly', 'combined'), qtyDecimals: true }) });
  return fromBill(g, 'C5 fractional quantities (2.500, 12.750, 0.333)', ['C5']);
}
export function batchMrp(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { theme: 'pharma', wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, stdCols('intra', { batch: true, mrp: true }), 'taxableOnly', 'combined'),
    spec: (s) => mapLines(s, (l, i) => ({ ...l, batch: `B${4800 + i * 37}/EXP${String((i % 12) + 1).padStart(2, '0')}27`, mrpPaise: Math.round(l.ratePaise * 1.3) })) });
  return fromBill(g, 'C6 batch number (with expiry glued in) and MRP columns', ['C6'], { note: 'Expiry has no column. It sits inside the batch token and truth.batch is that token.' });
}
export function serialLists(seed: number): SpecialBuild {
  const g = itemBill('T1', seed, (l, i) => (i === 0 ? { ...l, description: `${l.description} S/N: AX1001, AX1002, AX1003, AX1004, AX1005` } : l));
  return fromBill(g, 'C7 serial numbers listed inside a description', ['C7'], { note: 'Serial numbers are not quantities.' });
}
export function freeGoods(seed: number): SpecialBuild {
  const g = itemBill('T1', seed, (l, i) => (i === 1 ? { ...l, ratePaise: 0 } : l));
  return fromBill(g, 'C8 free goods at rate 0.00', ['C8'], { note: 'A line with rate 0 and amount 0.00 is a real line.' });
}
export function negativeLines(seed: number): SpecialBuild {
  const g = itemBill('T1', seed, (l, i) => (i === 1 ? { ...l, qtyMilli: -Math.abs(l.qtyMilli) } : l), { lineCount: 4 });
  return fromBill(g, 'C9 a returned line with negative quantity and amount', ['C9'], { note: 'Negative line printed with a minus sign.' });
}
export function serviceBill(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { theme: 'services', wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, ['sno', 'desc', 'hsn', 'rate', 'amount', 'gstRate', 'cgstAmt', 'sgstAmt'], 'taxableOnly', 'combined'),
    spec: (s) => mapLines(s, (l) => ({ ...l, qtyMilli: 1000, unit: null, hsn: '9983' })) });
  return fromBill(g, 'C10 service bill without quantity and unit columns', ['C10'], { notPrinted: ['lines.qtyMilli', 'lines.unit'], note: 'Quantity is 1 and the rate is the amount.' });
}
export function subTotalRows(seed: number): SpecialBuild {
  const g = buildBill('T7', seed);
  return fromBill(g, 'C11 multi-page bill with Carried forward and Brought forward rows', ['C11'], { note: 'Running rows are not goods lines.' });
}
export function columnOrder(seed: number, tag: 'C12' | 'C13' | 'C14'): SpecialBuild {
  const g = findBill('T1', (b) => autoTags(b).includes(tag), seed);
  return fromBill(g, `${tag} unusual column set or order`, [tag]);
}
export function twoHundredLines(seed: number): SpecialBuild {
  const g = buildBill('T7', seed, { lineCount: 200 });
  return fromBill(g, 'C15 a 200-line bill over many pages', ['C15'], { note: 'Page count is large. Totals only on the last page.' });
}
export function itemAlias(seed: number): SpecialBuild {
  const g = itemBill('T1', seed, (l) => l);
  const l0 = g.truth.lines[0]!;
  const base = fromBill(g, 'C16 printed item name is an alias of a stock item', ['C16']);
  return { ...base, company: withCompany(base.company, { items: [{ id: 'itm-1', name: 'Standard Fastener Set', ...(l0.hsn ? { hsn: l0.hsn } : {}), aliases: [l0.description] }] }), flags: ['alias_match'], note: 'Line 1 must map to the stock item by its alias.' };
}
