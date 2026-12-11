// path: src/extract/columnDictionary.ts
// DATA ONLY. Extend synonym lists from real bills without touching logic.

export type ColumnType =
  | 'serial' | 'description' | 'hsn' | 'qty' | 'unit' | 'rate' | 'mrp'
  | 'discount' | 'taxable'
  | 'cgstRate' | 'cgstAmt' | 'sgstRate' | 'sgstAmt'
  | 'igstRate' | 'igstAmt' | 'taxRate' | 'taxAmt' | 'cess'
  | 'batch' | 'expiry' | 'amount';

export interface ColumnDef { type: ColumnType; synonyms: string[] }

export const COLUMN_DICTIONARY: ColumnDef[] = [
  { type: 'serial', synonyms: ['s no', 'sl', 'sl no', 'sr', 'sr no', 'sno', '#'] },
  { type: 'description', synonyms: ['description of goods', 'description', 'particulars', 'item', 'item name', 'product', 'goods', 'name of product', 'item description'] },
  { type: 'hsn', synonyms: ['hsn', 'hsn sac', 'hsn/sac', 'sac', 'hsn code'] },
  { type: 'qty', synonyms: ['qty', 'quantity', 'nos', 'qnty'] },
  { type: 'unit', synonyms: ['unit', 'uom', 'u/m', 'per'] },
  { type: 'rate', synonyms: ['rate', 'price', 'rate/unit', 'unit price', 'rate per unit', 'price/unit'] },
  { type: 'mrp', synonyms: ['mrp', 'm.r.p', 'max retail price'] },
  { type: 'discount', synonyms: ['disc', 'disc%', 'discount', 'discount%', 'disc amt', 'trade discount'] },
  { type: 'taxable', synonyms: ['taxable value', 'taxable amt', 'taxable amount', 'net amount', 'net', 'taxable'] },
  { type: 'cgstRate', synonyms: ['cgst rate', 'cgst%', 'cgst @', 'cgst rate %'] },
  { type: 'cgstAmt', synonyms: ['cgst', 'cgst amt', 'cgst amount', 'cgst rs'] },
  { type: 'sgstRate', synonyms: ['sgst rate', 'sgst%', 'sgst @', 'sgst rate %'] },
  { type: 'sgstAmt', synonyms: ['sgst', 'sgst amt', 'sgst amount', 'sgst rs'] },
  { type: 'igstRate', synonyms: ['igst rate', 'igst%', 'igst @', 'igst rate %'] },
  { type: 'igstAmt', synonyms: ['igst', 'igst amt', 'igst amount', 'igst rs'] },
  { type: 'taxRate', synonyms: ['gst %', 'gst rate', 'tax %', 'tax rate', 'gst', 'rate of tax'] },
  { type: 'taxAmt', synonyms: ['gst amt', 'tax amt', 'tax amount', 'gst amount'] },
  { type: 'cess', synonyms: ['cess', 'cess amt', 'cess amount'] },
  { type: 'batch', synonyms: ['batch', 'batch no', 'b no', 'lot', 'lot no'] },
  { type: 'expiry', synonyms: ['expiry', 'exp', 'exp date', 'expiry date', 'best before'] },
  { type: 'amount', synonyms: ['amount', 'total', 'line total', 'value', 'net value', 'amount rs'] },
];

export const NEGATIVE_HEADERS: string[] = [
  'hsn summary', 'tax summary', 'amount in words', 'declaration',
  'bank details', 'terms & conditions', 'authorised signatory',
  'sub total', 'grand total', 'prepared by', 'checked by',
];
