// src/fixtures/style.ts
// How one fake bill LOOKS: label wording, column set and order, date and number format.
// Every choice is drawn from the seed, so the same seed always gives the same style.
import type { TaxMode } from '../core/types.ts';
import type { Rng } from './random.ts';

export type ColKey = 'sno' | 'desc' | 'hsn' | 'qty' | 'unit' | 'rate' | 'disc' | 'taxable' | 'gstRate'
  | 'cgstRate' | 'cgstAmt' | 'sgstRate' | 'sgstAmt' | 'igstRate' | 'igstAmt' | 'amount' | 'batch' | 'mrp';
export type TaxLayout = 'combined' | 'split' | 'rateOnly' | 'none';
/** What the printed 'Amount' column holds: taxable value, or line total (taxable + tax). */
export type AmountMode = 'taxableOnly' | 'both' | 'totalOnly';
export type DateFormat = 'slash' | 'dashShort' | 'dotted' | 'monShort' | 'long' | 'ordinal' | 'iso';

export interface Labels {
  invoiceNo: string; invoiceDate: string; placeOfSupply: string; reverseCharge: string; billTo: string; shipTo: string;
  gstin: string; totalTaxable: string; grandTotal: string; amountInWords: string; roundOff: string; title: string;
}
export const LABEL_SETS: readonly Labels[] = [
  { invoiceNo: 'Invoice No', invoiceDate: 'Invoice Date', placeOfSupply: 'Place of Supply', reverseCharge: 'Reverse Charge', billTo: 'Bill To', shipTo: 'Ship To', gstin: 'GSTIN', totalTaxable: 'Taxable Value', grandTotal: 'Grand Total', amountInWords: 'Amount in Words', roundOff: 'Round Off', title: 'TAX INVOICE' },
  { invoiceNo: 'Bill No', invoiceDate: 'Dated', placeOfSupply: 'Place of Supply', reverseCharge: 'Tax Payable on Reverse Charge', billTo: 'Buyer', shipTo: 'Consignee', gstin: 'GST No', totalTaxable: 'Sub Total', grandTotal: 'Total', amountInWords: 'Rupees in Words', roundOff: 'Rounding', title: 'INVOICE' },
  { invoiceNo: 'Inv #', invoiceDate: 'Date', placeOfSupply: 'POS', reverseCharge: 'RCM', billTo: 'Billed To', shipTo: 'Shipped To', gstin: 'GSTIN/UIN', totalTaxable: 'Total Taxable', grandTotal: 'Net Payable', amountInWords: 'Total in Words', roundOff: 'Round off', title: 'TAX INVOICE' },
  { invoiceNo: 'Invoice Number', invoiceDate: 'Bill Date', placeOfSupply: 'Place of Supply', reverseCharge: 'Reverse Charge', billTo: 'Customer', shipTo: 'Delivery At', gstin: 'GSTIN', totalTaxable: 'Taxable Amount', grandTotal: 'Invoice Total', amountInWords: 'Amount Chargeable (in words)', roundOff: 'Rounded Off', title: 'Tax Invoice' },
];

// Header wording per column; one is picked per bill. Words may wrap onto 2 lines in a narrow column.
export const COL_LABELS: Record<ColKey, readonly string[]> = {
  sno: ['S.No', 'Sl.', 'No.', '#'], desc: ['Description of Goods', 'Particulars', 'Item Description', 'Item'],
  hsn: ['HSN/SAC', 'HSN Code', 'HSN'], qty: ['Qty', 'Quantity', 'Qty.'], unit: ['Unit', 'UOM', 'Per'],
  rate: ['Rate', 'Price', 'Unit Price'], disc: ['Disc %'], taxable: ['Taxable Value', 'Taxable Amt'],
  gstRate: ['GST %', 'Tax %', 'GST Rate'], cgstRate: ['CGST %', 'CGST Rate'], cgstAmt: ['CGST Amt', 'CGST'],
  sgstRate: ['SGST %', 'SGST Rate'], sgstAmt: ['SGST Amt', 'SGST'], igstRate: ['IGST %', 'IGST Rate'],
  igstAmt: ['IGST Amt', 'IGST'], amount: ['Amount', 'Total', 'Line Total'], batch: ['Batch', 'Batch No'], mrp: ['MRP', 'M.R.P.'],
};

export interface BillStyle {
  labelSet: number; labels: Labels; colLabels: Partial<Record<ColKey, string>>;
  dateFormat: DateFormat; numberFormat: 'indian' | 'plain'; qtyDecimals: boolean; percentSign: boolean;
  totalsPrefix: '' | 'Rs. ' | '₹'; showWords: boolean; roundOff: boolean; showHsnSummary: boolean;
  taxLayout: TaxLayout; amountMode: AmountMode; discShows: 'pct' | 'amt'; joinUnit: boolean;
  columns: ColKey[]; fontSize: number; colGap: number;
}
export interface StyleHints { fontSize?: number; colGap?: number; hasBatch?: boolean; noHsnSummary?: boolean; keepSno?: boolean }

const DATE_FORMATS: readonly DateFormat[] = ['slash', 'dashShort', 'dotted', 'monShort', 'long', 'ordinal', 'iso'];

function taxColumns(mode: TaxMode, layout: TaxLayout): ColKey[] {
  if (mode === 'none' || layout === 'none') return [];
  if (layout === 'rateOnly') return ['gstRate'];
  if (mode === 'intra') return layout === 'split' ? ['cgstRate', 'cgstAmt', 'sgstRate', 'sgstAmt'] : ['gstRate', 'cgstAmt', 'sgstAmt'];
  return layout === 'split' ? ['igstRate', 'igstAmt'] : ['gstRate', 'igstAmt'];
}

export function pickStyle(rng: Rng, taxMode: TaxMode, hints: StyleHints = {}): BillStyle {
  const labelSet = rng.int(0, LABEL_SETS.length - 1);
  const taxLayout: TaxLayout = taxMode === 'none' ? 'none' : rng.pick<TaxLayout>(['combined', 'combined', 'split', 'rateOnly', 'none']);
  const hasTaxCols = taxLayout === 'combined' || taxLayout === 'split';
  let amountMode: AmountMode;
  if (taxMode === 'none') amountMode = 'totalOnly';
  else if (hasTaxCols) amountMode = rng.pick<AmountMode>(['taxableOnly', 'both', 'totalOnly']);
  else amountMode = rng.chance(0.7) ? 'taxableOnly' : 'totalOnly';

  const hasHsn = rng.chance(0.8), hasUnit = rng.chance(0.7), hasDisc = rng.chance(0.35);
  const sno = hints.keepSno === false ? false : rng.chance(0.85);
  const variant = rng.next();
  let mid: ColKey[];
  if (variant < 0.55) mid = ['hsn', 'batch', 'qty', 'unit', 'mrp', 'rate', 'disc'];
  else if (variant < 0.85) mid = ['qty', 'unit', 'hsn', 'batch', 'mrp', 'rate', 'disc'];
  else mid = ['hsn', 'batch', 'mrp', 'rate', 'qty', 'unit', 'disc'];
  const keep = (k: ColKey): boolean => {
    if (k === 'hsn') return hasHsn; if (k === 'unit') return hasUnit; if (k === 'disc') return hasDisc;
    if (k === 'batch' || k === 'mrp') return hints.hasBatch === true; return true;
  };
  const columns: ColKey[] = [];
  if (sno) columns.push('sno');
  columns.push('desc', ...mid.filter(keep));
  const tax = taxColumns(taxMode, taxLayout);
  if (amountMode === 'both') columns.push('taxable', ...tax, 'amount');
  else if (amountMode === 'taxableOnly') columns.push('amount', ...tax);
  else columns.push(...tax, 'amount');

  const colLabels: Partial<Record<ColKey, string>> = {};
  for (const k of columns) colLabels[k] = rng.pick(COL_LABELS[k]);
  const discShows = rng.chance(0.6) ? 'pct' : 'amt';
  if (discShows === 'amt') colLabels.disc = rng.pick(['Discount', 'Disc.']);
  return {
    labelSet, labels: LABEL_SETS[labelSet] as Labels, colLabels,
    dateFormat: rng.pick(DATE_FORMATS), numberFormat: rng.chance(0.6) ? 'indian' : 'plain',
    qtyDecimals: rng.chance(0.4), percentSign: rng.chance(0.5),
    totalsPrefix: rng.pick<'' | 'Rs. ' | '₹'>(['', '', 'Rs. ', '₹']),
    showWords: rng.chance(0.7), roundOff: rng.chance(0.5),
    showHsnSummary: taxMode !== 'none' && hints.noHsnSummary !== true && rng.chance(0.6),
    taxLayout, amountMode, discShows, joinUnit: !hasUnit && rng.chance(0.6),
    columns, fontSize: hints.fontSize ?? 9, colGap: hints.colGap ?? 6,
  };
}
