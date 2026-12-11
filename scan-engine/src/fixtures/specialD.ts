// src/fixtures/specialD.ts
// Coverage group D (numbers and text): Western digit grouping, currency prefixes, negative styles, paise in words, ambiguous dates,
// invoice number forms, decoy numbers, a Kannada line.
import { buildBill } from './fromSpec.ts';
import { addFootnote, addNearWord, prefixMoney, restyleNegatives, toWesternGrouping } from './docOps.ts';
import { customColumns, firstGood, fromBill } from './specialCommon.ts';
import { negativeLines } from './specialC.ts';
import { stdCols } from './specialB.ts';
import type { SpecialBuild } from './golden/types.ts';

const bigBill = (seed: number) => firstGood(seed, (s) => buildBill('T1', s, { wishes: { taxMode: 'intra' }, style: (st) => ({ ...st, numberFormat: 'indian' }),
  spec: (sp) => ({ ...sp, lines: sp.lines.map((l) => ({ ...l, ratePaise: l.ratePaise * 40 })) }) }), (b) => b.truth.totals.grandTotal >= 10000000);
export function westernGrouping(seed: number): SpecialBuild {
  const g = bigBill(seed);
  return fromBill(g, 'D2 amounts grouped 123,456.78 instead of 1,23,456.78', ['D1', 'D2'], { doc: toWesternGrouping(g.doc), note: 'Same value, Western grouping.' });
}
export function currencyPrefix(seed: number, mode: 'glued' | 'separate'): SpecialBuild {
  const g = buildBill('T2', seed, { wishes: { taxMode: 'intra' } });
  return fromBill(g, `D3 every amount starts with Rs. (${mode})`, ['D3'], { doc: prefixMoney(g.doc, 'Rs.', mode) });
}
export function negativeStyle(seed: number, mode: 'brackets' | 'trailing' | 'cr'): SpecialBuild {
  const b = negativeLines(seed), g = buildBill('T1', seed, { lineCount: 4, wishes: { taxMode: 'intra' }, style: (s) => customColumns(s, stdCols('intra'), 'taxableOnly', 'combined'), spec: (sp) => ({ ...sp, lines: sp.lines.map((l, i) => (i === 1 ? { ...l, qtyMilli: -Math.abs(l.qtyMilli) } : l)) }) });
  return { ...b, doc: restyleNegatives(g.doc, mode), tags: [...b.tags, 'D4'], title: `D4 negative amounts printed as ${mode}`, note: `Negative values shown as ${mode}.` };
}
export function paiseInWords(seed: number): SpecialBuild {
  const g = firstGood(seed, (s) => buildBill('T1', s, { wishes: { taxMode: 'intra' }, style: (st) => ({ ...st, showWords: true, roundOff: false }) }), (b) => b.truth.totals.grandTotal % 100 !== 0);
  return fromBill(g, 'D8 amount in words with paise', ['D8'], { note: 'Words end with "and ... Paise".' });
}
export function ambiguousDate(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { spec: (s) => ({ ...s, invoiceDate: '2026-11-04' }), style: (st) => ({ ...st, dateFormat: 'slash' }) });
  return fromBill(g, 'D9 date 04/11/2026 can be read two ways', ['D9'], { acceptable: ['ready', 'needs_attention'], note: 'Indian bills read day first. Reading 11 April would be wrong.' });
}
export function invoiceNoForm(seed: number): SpecialBuild {
  const g = buildBill('T2', seed, { spec: (s) => ({ ...s, invoiceNo: 'GT/26-27/0042-A' }) });
  return fromBill(g, 'D10 invoice number with slashes, dash and a letter', ['D10']);
}
export function decoyNumbers(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' } });
  const anchor = g.style.labels.invoiceNo.split(' ')[0] as string;
  const hex = Array.from({ length: 64 }, (_, i) => '0123456789abcdef'[(seed * 7 + i * 13) % 16]).join('');
  const r = addNearWord(g.doc, 0, anchor, ['PO No: 4500012345', 'E-Way Bill No: 281012345678', 'Vehicle No: KA 25 AB 1234', `IRN: ${hex.slice(0, 32)}`, 'Ack No: 112610012345678']);
  return fromBill(g, 'D11 PO, e-way, vehicle, IRN and Ack numbers near the invoice number', ['D11'], { doc: r.doc, note: `${r.placed} decoy lines placed. None is the invoice number.` });
}
export function kannadaLine(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { taxMode: 'intra' } });
  const f = addFootnote(g.doc, 0, 'ಧನ್ಯವಾದಗಳು');
  return fromBill(g, 'D13 a Kannada thank-you line at the bottom', ['D13'], { doc: f.doc, note: 'UNVERIFIED: Kannada word. Test data only.' });
}
