// src/extract/labels.ts
// Label dictionary as DATA. Each phrase is a list of normalised tokens (see normTok in labelScan.ts):
// lower case, '.' ':' ',' ( ) removed, '#' and 'number' / 'nos' read as 'no'.
// Add a way of writing a label by adding one line here. Longest phrase wins. `weight` = how sure a hit is.
export type LabelKind =
  | 'invoiceNo' | 'invoiceDate' | 'dueDate' | 'placeOfSupply' | 'reverseCharge' | 'irn' | 'gstin' | 'pan'
  | 'otherNo'     // PO no, order no, challan no, e-way bill no, vehicle no, LR no, ack no ...: NEVER an invoice number (D11)
  | 'otherDate'   // PO date, e-way date, ack date, supply date ...: NEVER the invoice date
  | 'copy';       // 'Original for Recipient', 'Customer Copy': only ends a value

export interface LabelDef { kind: LabelKind; phrase: string[]; weight: number; bare?: boolean }
const p = (s: string): string[] => s.split(' ');
const L = (kind: LabelKind, weight: number, phrases: string[], bare = false): LabelDef[] =>
  phrases.map((s) => ({ kind, phrase: p(s), weight, ...(bare ? { bare: true } : {}) }));

export const LABELS: LabelDef[] = [
  // invoice number (English, common Latin-letter Hindi, Devanagari)
  ...L('invoiceNo', 1.0, ['invoice no', 'tax invoice no', 'inv no', 'tax inv no', 'e invoice no', 'चालान सं', 'चालान संख्या', 'चालान नं', 'बिल सं', 'बिल नं', 'बिल संख्या']),
  ...L('invoiceNo', 0.95, ['bill no', 'cash bill no', 'cash memo no', 'bil no', 'retail invoice no', 'sales invoice no', 'bill of supply no']),
  ...L('invoiceNo', 0.7, ['document no', 'doc no', 'voucher no']),
  // invoice date
  ...L('invoiceDate', 1.0, ['invoice date', 'inv date', 'tax invoice date', 'bill date', 'cash bill date', 'inv dt', 'invoice dt', 'bill dt', 'दिनांक', 'तारीख', 'tarikh', 'dinank']),
  ...L('invoiceDate', 0.8, ['document date', 'doc date']),
  ...L('invoiceDate', 0.7, ['dated', 'date', 'dt'], true),
  // due date
  ...L('dueDate', 1.0, ['due date', 'payment due date', 'payment due on', 'due on', 'pay by', 'payable by', 'payment due', 'due dt']),
  // place of supply
  ...L('placeOfSupply', 1.0, ['place of supply', 'supply place', 'place of supply / state', 'state of supply']),
  ...L('placeOfSupply', 0.8, ['pos']),
  // reverse charge
  ...L('reverseCharge', 1.0, ['whether tax is payable on reverse charge', 'whether tax payable on reverse charge', 'tax payable on reverse charge', 'tax is payable on reverse charge', 'reverse charge applicable', 'subject to reverse charge', 'under reverse charge', 'reverse charge']),
  ...L('reverseCharge', 0.9, ['rcm', 'rc']),
  // IRN
  ...L('irn', 1.0, ['irn', 'irn no', 'invoice reference no', 'e invoice irn']),
  // party identifiers (used only to end values and to find parties)
  ...L('gstin', 1.0, ['gstin/uin', 'gstin', 'gst no', 'gst in', 'gstin no', 'gst reg no', 'gst registration no', 'gst identification no', 'gst', 'uin', 'gstn']),
  ...L('pan', 1.0, ['pan no', 'pan', 'pan/it no', 'it pan']),
  // things that must NEVER be taken as the invoice number or date
  ...L('otherNo', 1.0, ['po no', 'po', 'p o no', 'purchase order no', 'purchase order', 'order no', 'buyer order no', 'buyers order no', 'customer po no', 'cust po no', 'challan no', 'delivery challan no', 'dc no', 'chalan no',
    'e way bill no', 'eway bill no', 'e-way bill no', 'ewb no', 'ewaybill no', 'vehicle no', 'veh no', 'vehicle number', 'truck no', 'lr no', 'gr no', 'lr/gr no', 'ack no', 'ack number', 'acknowledgement no', 'ref no', 'reference no', 'your ref no', 'our ref no',
    'transport no', 'transporter id', 'transporter doc no', 'delivery note', 'delivery note no', 'dispatch doc no', 'dispatch no', 'despatch doc no', 'bill of lading no', 'lut no', 'quotation no', 'quote no', 'indent no', 'work order no', 'wo no',
    'gate pass no', 'docket no', 'consignment no', 'awb no', 'cn no', 'so no', 'sales order no', 'mode of transport', 'transport mode']),
  ...L('otherDate', 1.0, ['po date', 'order date', 'purchase order date', 'buyer order date', 'challan date', 'dc date', 'e way bill date', 'eway bill date', 'e-way bill date', 'ewb date', 'ack date', 'acknowledgement date', 'lr date', 'gr date',
    'delivery date', 'dispatch date', 'despatch date', 'ship date', 'supply date', 'date of supply', 'time of supply', 'removal date', 'date of removal', 'ref date', 'reference date', 'valid till', 'valid upto', 'validity', 'irn date', 'quotation date']),
  // copy captions
  ...L('copy', 1.0, ['original for recipient', 'original for buyer', 'duplicate for transporter', 'duplicate for supplier', 'triplicate for supplier', 'original for', 'duplicate for', 'triplicate for', 'customer copy', 'office copy', 'transporter copy', 'supplier copy', 'buyer copy', 'extra copy']),
];

/** Words that appear in document titles; a line made only of these is a title, not a name. */
export const TITLE_WORDS = new Set(['tax', 'invoice', 'bill', 'of', 'supply', 'cash', 'memo', 'credit', 'debit', 'note', 'original', 'duplicate', 'triplicate',
  'for', 'recipient', 'transporter', 'supplier', 'copy', 'retail', 'e-invoice', 'einvoice', 'proforma', 'gst', 'sales', 'customer', 'office', 'estimate', 'quotation', 'receipt', 'buyer', 'a', 'the', 'is', 'not']);

/** Longest phrase length, so the scanner knows how far to look. */
export const MAX_PHRASE = Math.max(...LABELS.map((l) => l.phrase.length));
