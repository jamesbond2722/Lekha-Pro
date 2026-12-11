// src/fixtures/blocks.ts
// Header-side blocks shared by the templates: title, supplier, invoice details, party blocks, footer.
import type { DocKind } from '../core/types.ts';
import type { BillTruth, SpecParty } from './spec.ts';
import type { BillStyle } from './style.ts';
import { fmtDate } from './format.ts';
import { PageBuilder, PITCH, wrapText } from './render.ts';

// Batch 5: the title now also covers the other document kinds (credit note, proforma ...). Earlier kinds print exactly as before.
const KIND_TITLES: Partial<Record<DocKind, string>> = {
  bill_of_supply: 'BILL OF SUPPLY', expense_receipt: 'CASH BILL', credit_note: 'CREDIT NOTE', debit_note: 'DEBIT NOTE',
  proforma: 'PROFORMA INVOICE', quotation: 'QUOTATION', purchase_order: 'PURCHASE ORDER', delivery_challan: 'DELIVERY CHALLAN',
};
export function titleFor(t: BillTruth, s: BillStyle): string {
  return KIND_TITLES[t.kind] ?? s.labels.title;
}

/** Supplier name, address and GSTIN. Returns the y after the block. */
export function drawSupplier(pb: PageBuilder, t: BillTruth, s: BillStyle, x: number, y: number, maxW: number,
  align: 'left' | 'center' = 'left', secondScript = false): number {
  const big = s.fontSize + 5;
  const ax = align === 'center' ? x + maxW / 2 : x;
  const o = { size: big, align } as const;
  let cy = y;
  for (const part of wrapText(t.supplier.name.toUpperCase(), maxW, big)) { pb.text(ax, cy, part, o); cy += big * PITCH; }
  if (secondScript) { pb.text(ax, cy, 'कर चालान', { size: s.fontSize, align }); cy += s.fontSize * PITCH; }
  for (const line of t.supplier.address) {
    for (const w of wrapText(line, maxW, s.fontSize)) { pb.text(ax, cy, w, { size: s.fontSize, align }); cy += s.fontSize * PITCH; }
  }
  if (t.supplier.gstin) { pb.text(ax, cy, `${s.labels.gstin}: ${t.supplier.gstin}`, { size: s.fontSize, align }); cy += s.fontSize * PITCH; }
  return cy;
}

export interface MetaRow { label: string; value: string }
export function metaRows(t: BillTruth, s: BillStyle, bilingual = false): MetaRow[] {
  const L = s.labels;
  const rows: MetaRow[] = [
    { label: bilingual ? `चालान सं. / ${L.invoiceNo}` : L.invoiceNo, value: t.invoiceNo },
    { label: bilingual ? `दिनांक / ${L.invoiceDate}` : L.invoiceDate, value: fmtDate(t.invoiceDate, s.dateFormat) },
  ];
  if (t.placeOfSupplyState) rows.push({ label: L.placeOfSupply, value: `${t.placeOfSupplyState}${t.placeOfSupplyStateCode ? ` (${t.placeOfSupplyStateCode})` : ''}` });
  if (t.kind !== 'expense_receipt') rows.push({ label: L.reverseCharge, value: t.reverseCharge ? 'Yes' : 'No' });
  return rows;
}

/** Label : value rows. Labels left-aligned at x, values start at x + labelW. Returns y after the block. */
export function drawMeta(pb: PageBuilder, rows: MetaRow[], s: BillStyle, x: number, y: number, labelW: number, colon = true): number {
  let cy = y;
  for (const r of rows) {
    pb.text(x, cy, colon ? `${r.label} :` : r.label, { size: s.fontSize });
    pb.text(x + labelW, cy, r.value, { size: s.fontSize });
    cy += s.fontSize * PITCH;
  }
  return cy;
}
/** Widest label in the block, so values never overlap labels. */
export function metaLabelWidth(rows: MetaRow[], s: BillStyle, measureFn: (t: string, size: number) => number): number {
  return rows.reduce((m, r) => Math.max(m, measureFn(r.label + ' :', s.fontSize)), 0) + s.fontSize;
}

export function drawParty(pb: PageBuilder, title: string, p: SpecParty, s: BillStyle, x: number, y: number, maxW: number): number {
  let cy = y;
  pb.text(x, cy, `${title}:`, { size: s.fontSize }); cy += s.fontSize * PITCH;
  pb.text(x, cy, p.name, { size: s.fontSize + 1 }); cy += (s.fontSize + 1) * PITCH;
  for (const line of p.address) for (const w of wrapText(line, maxW, s.fontSize)) { pb.text(x, cy, w, { size: s.fontSize }); cy += s.fontSize * PITCH; }
  if (p.gstin) { pb.text(x, cy, `${s.labels.gstin}: ${p.gstin}`, { size: s.fontSize }); cy += s.fontSize * PITCH; }
  if (p.stateName && p.stateCode) { pb.text(x, cy, `State: ${p.stateName}, Code: ${p.stateCode}`, { size: s.fontSize }); cy += s.fontSize * PITCH; }
  return cy;
}

export function drawFooter(pb: PageBuilder, t: BillTruth, s: BillStyle, x: number, y: number, w: number): number {
  const fs = s.fontSize - 1;
  let cy = y;
  pb.text(x, cy, 'Bank Details: Example Bank, A/c No. 123456789012, IFSC EXMP0001234', { size: fs }); cy += fs * PITCH;
  for (const l of wrapText('Declaration: We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.', w * 0.6, fs)) {
    pb.text(x, cy, l, { size: fs }); cy += fs * PITCH;
  }
  pb.text(x + w, y, `For ${t.supplier.name}`, { size: fs, align: 'right' });
  pb.text(x + w, y + fs * PITCH * 3, 'Authorised Signatory', { size: fs, align: 'right' });
  return Math.max(cy, y + fs * PITCH * 4);
}
