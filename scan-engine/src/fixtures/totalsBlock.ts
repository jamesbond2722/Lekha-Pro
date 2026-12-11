// src/fixtures/totalsBlock.ts
// Totals, amount in words and the HSN summary.
import type { BillTruth, HsnRow } from './spec.ts';
import type { BillStyle } from './style.ts';
import { fmtMoney, fmtRate } from './format.ts';
import { PageBuilder, PITCH, longestWord, measure, wrapText } from './render.ts';

export interface TotalRow { label: string; value: string }
export function totalRows(t: BillTruth, s: BillStyle): TotalRow[] {
  const L = s.labels, nf = s.numberFormat, px = s.totalsPrefix;
  const m = (p: number): string => px + fmtMoney(p, nf);
  const rows: TotalRow[] = [];
  if (t.taxMode !== 'none') rows.push({ label: L.totalTaxable, value: m(t.totals.taxableTotal) });
  for (const c of t.charges) rows.push({ label: c.label, value: m(c.amountPaise) });
  if (t.taxMode === 'intra') { rows.push({ label: 'CGST', value: m(t.totals.cgst) }, { label: 'SGST', value: m(t.totals.sgst) }); }
  if (t.taxMode === 'inter') rows.push({ label: 'IGST', value: m(t.totals.igst) });
  if (t.totals.cess !== 0) rows.push({ label: 'Cess', value: m(t.totals.cess) });
  if (t.roundOffOn) rows.push({ label: L.roundOff, value: m(t.totals.roundOff) });
  rows.push({ label: L.grandTotal, value: m(t.totals.grandTotal) });
  return rows;
}

/** Right-hand totals block. Labels start at labelX, values are right-aligned at rightX. Returns y after the block. */
export function drawTotals(pb: PageBuilder, t: BillTruth, s: BillStyle, labelX: number, rightX: number, y: number): number {
  let cy = y;
  const rows = totalRows(t, s);
  rows.forEach((r, i) => {
    const last = i === rows.length - 1;
    const size = last ? s.fontSize + 1 : s.fontSize;
    pb.text(labelX, cy, r.label, { size });
    pb.text(rightX, cy, r.value, { size, align: 'right' });
    cy += size * PITCH;
  });
  return cy;
}

export function drawWords(pb: PageBuilder, t: BillTruth, s: BillStyle, x: number, y: number, w: number): number {
  if (!s.showWords || t.totals.grandTotalWords === '') return y;
  const text = `${s.labels.amountInWords}: ${t.totals.grandTotalWords}`;
  return pb.block(x, y, wrapText(text, w, s.fontSize), { size: s.fontSize });
}

/** HSN / tax summary with fixed columns: HSN, taxable value, rate, then tax amounts (CGST + SGST, or IGST), total tax. */
export function drawHsnSummary(pb: PageBuilder, t: BillTruth, s: BillStyle, x: number, y: number, w: number): number {
  if (t.taxMode === 'none' || t.hsnSummary.length === 0) return y;
  const size = s.fontSize - 1, nf = s.numberFormat;
  const intra = t.taxMode === 'intra';
  const heads = intra ? ['HSN/SAC', 'Taxable Value', 'Rate', 'CGST Amt', 'SGST Amt', 'Total Tax'] : ['HSN/SAC', 'Taxable Value', 'Rate', 'IGST Amt', 'Total Tax'];
  const body = t.hsnSummary.map((r: HsnRow) => {
    const base = [r.hsn, fmtMoney(r.taxablePaise, nf), fmtRate(r.gstRateBp, s)];
    return intra ? [...base, fmtMoney(r.cgstPaise, nf), fmtMoney(r.sgstPaise, nf), fmtMoney(r.taxPaise, nf)] : [...base, fmtMoney(r.igstPaise, nf), fmtMoney(r.taxPaise, nf)];
  });
  const colW = heads.map((h, i) => Math.max(longestWord(h, size), ...body.map((b) => measure(b[i] as string, size))) + 10);
  const total = colW.reduce((a, b) => a + b, 0);
  const scale = total < w ? w / total : 1;
  let cx = x, cy = y;
  const xs = colW.map((cw) => { const v = cx; cx += cw * scale; return { x: v, w: cw * scale }; });
  heads.forEach((h, i) => { const c = xs[i]!; if (i === 0) pb.text(c.x, cy, h, { size }); else pb.text(c.x + c.w - 4, cy, h, { size, align: 'right' }); });
  cy += size * PITCH;
  for (const b of body) {
    b.forEach((v, i) => { const c = xs[i]!; if (i === 0) pb.text(c.x, cy, v, { size }); else pb.text(c.x + c.w - 4, cy, v, { size, align: 'right' }); });
    cy += size * PITCH;
  }
  return cy;
}
