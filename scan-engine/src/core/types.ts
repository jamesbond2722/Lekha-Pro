// src/core/types.ts
// SHARED CONTRACT. No session may change this file (see STATE.md "Contract change requests").

export type Paise = number;      // integer. Never a float.
export type QtyMilli = number;   // integer. 1 unit = 1000.
export type Bp = number;         // basis points. 1800 = 18.00 %
export type IsoDate = string;    // 'YYYY-MM-DD'

// ---------- input: what an adapter gives the engine ----------
export interface BBox { page: number; x: number; y: number; w: number; h: number }
// Origin top-left, y grows downward, same units as the page width and height.
export interface Word { text: string; x: number; y: number; w: number; h: number; conf?: number } // conf 0..1
export interface OcrPage { index: number; width: number; height: number; rotationDeg?: number; words: Word[] }
export interface OcrDocument {
  id: string; fileName: string; fileHash: string;
  source: 'pdf-text' | 'ocr' | 'mixed';
  pages: OcrPage[];
  qrPayloads?: { page: number; text: string }[];
}

// ---------- input: what the engine knows about the company ----------
export interface LedgerRef { id: string; name: string; groupName: string; gstin?: string; pan?: string; stateCode?: string; aliases?: string[] }
export interface ItemRef { id: string; name: string; hsn?: string; unit?: string; gstRateBp?: Bp; aliases?: string[] }
export interface KnownInvoice { supplierLedgerId?: string; supplierGstin?: string; invoiceNo: string; date: IsoDate; totalPaise: Paise; fileHash?: string; voucherId?: string }
export interface SupplierTemplate { supplierKey: string; columnOrder?: string[]; labelFixes?: Record<string, string>; itemAliases?: Record<string, string>; lastUsed: IsoDate }
export interface CompanyContext {
  name: string; gstin?: string; stateCode?: string;
  fyStart: IsoDate; fyEnd: IsoDate; lockedBefore?: IsoDate;
  ledgers: LedgerRef[]; items: ItemRef[];
  knownInvoices: KnownInvoice[]; templates: SupplierTemplate[];
  today: IsoDate;                      // always passed in
}

// ---------- output: values with evidence ----------
export type FieldStatus = 'ok' | 'low' | 'missing' | 'conflict' | 'repaired';
export interface Field<T> {
  value: T | null; confidence: number; status: FieldStatus;
  raw?: string; where?: BBox;
  alternatives?: { value: T; confidence: number }[];
}
export type DocKind =
  | 'tax_invoice' | 'bill_of_supply' | 'credit_note' | 'debit_note' | 'expense_receipt'
  | 'proforma' | 'quotation' | 'purchase_order' | 'delivery_challan' | 'bank_statement'
  | 'eway_bill' | 'other_page' | 'unknown';

export interface Party { name: Field<string>; gstin: Field<string>; pan: Field<string>; stateCode: Field<string>; address?: Field<string> }

export interface ScanLine {
  lineNo: number; where?: BBox;
  description: Field<string>; hsn: Field<string>;
  qtyMilli: Field<QtyMilli>; unit: Field<string>;
  ratePaise: Field<Paise>; discountPaise: Field<Paise>;
  taxableValuePaise: Field<Paise>; gstRateBp: Field<Bp>;
  cgstPaise: Field<Paise>; sgstPaise: Field<Paise>; igstPaise: Field<Paise>; cessPaise: Field<Paise>;
  amountPaise: Field<Paise>;
  batch?: Field<string>; mrpPaise?: Field<Paise>;
}
export interface ChargeLine {
  kind: 'freight' | 'packing' | 'insurance' | 'discount' | 'roundoff' | 'tcs' | 'other';
  label: string; amountPaise: Paise; gstRateBp?: Bp; where?: BBox;
}
export interface Totals {
  taxableTotal: Field<Paise>; cgst: Field<Paise>; sgst: Field<Paise>; igst: Field<Paise>; cess: Field<Paise>;
  roundOff: Field<Paise>; grandTotal: Field<Paise>; amountInWords: Field<Paise>;
  hsnSummary?: { hsn: string; taxablePaise: Paise; gstRateBp: Bp; taxPaise: Paise }[];
}
export interface Issue {
  code: string; severity: 'block' | 'warn' | 'info';
  field?: string; message: string; fix?: string;
}
export type TaxMode = 'intra' | 'inter' | 'none' | 'unknown';
export interface ScanInvoice {
  id: string; kind: DocKind; direction: 'purchase' | 'sale' | 'unknown';
  pages: [number, number];
  supplier: Party; buyer: Party;
  invoiceNo: Field<string>; invoiceDate: Field<IsoDate>; placeOfSupplyState: Field<string>;
  reverseCharge: boolean; irn?: Field<string>;
  taxMode: TaxMode; priceIncludesTax: boolean;
  lines: ScanLine[]; charges: ChargeLine[]; totals: Totals;
  issues: Issue[];
  status: 'ready_for_review' | 'needs_attention' | 'blocked';
}
export interface ScanResult {
  documentId: string; invoices: ScanInvoice[];
  ignoredPages: { page: number; reason: string }[]; issues: Issue[];
}

// ---------- output: the draft the app can turn into a voucher ----------
export interface DraftLedgerLine { ledgerId?: string; ledgerName: string; side: 'Dr' | 'Cr'; amountPaise: Paise; suggested: boolean; note?: string }
export interface DraftStockLine { itemId?: string; itemName: string; hsn?: string; unit?: string; qtyMilli: QtyMilli; ratePaise: Paise; amountPaise: Paise; gstRateBp?: Bp; suggested: boolean }
export interface PurchaseVoucherDraft {
  voucherType: 'Purchase' | 'Debit Note' | 'Expense';
  date: IsoDate; supplierLedgerId?: string; supplierName: string; supplierGstin?: string;
  supplierInvoiceNo: string; narration: string;
  stockLines: DraftStockLine[]; ledgerLines: DraftLedgerLine[];
  totalDrPaise: Paise; totalCrPaise: Paise;          // must be equal
  attachmentHash: string; blockedBy: Issue[];
}
