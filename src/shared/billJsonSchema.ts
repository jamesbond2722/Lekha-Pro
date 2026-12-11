/**
 * LekhaPro: Versioned "LekhaPro Bill JSON" Schema & Prompt Generator (Part C)
 * Single source of truth shared between the UI prompt generator and `scan-engine`.
 * Rule: Strictly < 300 lines. Money converted to integer paise; qty to qty_milli.
 */

export const BILL_JSON_SCHEMA_VERSION = '1.0' as const;

export type BillJsonType = 'purchase' | 'sales' | 'expense' | 'credit_note' | 'debit_note';

export interface BillJsonParty {
  name: string | null;
  gstin: string | null;
  address?: string | null;
  stateCode?: string | null;
}

export interface BillJsonLineRaw {
  lineNo?: number;
  description: string | null;
  hsnSac?: string | null;
  quantity?: string | number | null;
  unit?: string | null;
  rate?: string | number | null;
  discount?: string | number | null;
  taxableValue?: string | number | null;
  gstRatePercent?: string | number | null;
  cgst?: string | number | null;
  sgst?: string | number | null;
  igst?: string | number | null;
  cess?: string | number | null;
}

export interface BillJsonChargeRaw {
  label: string;
  amount: string | number;
  gstRatePercent?: string | number | null;
}

export interface LekhaProBillJsonRaw {
  schemaVersion: string;
  billType: BillJsonType;
  supplier: BillJsonParty;
  buyer?: BillJsonParty;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  placeOfSupplyStateCode?: string | null;
  reverseCharge?: boolean;
  currency?: string;
  lines: BillJsonLineRaw[];
  additionalCharges?: BillJsonChargeRaw[];
  roundOff?: string | number | null;
  grandTotal: string | number | null;
  amountInWords?: string | null;
  paymentMode?: string | null;
  notes?: string | null;
  confidence?: Record<string, number>;
}

export interface NormalizedBillLinePaise {
  lineNo: number;
  description: string;
  hsnSac: string;
  qtyMilli: number;
  unit: string;
  ratePaise: number;
  discountPaise: number;
  taxablePaise: number;
  gstRateBp: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  cessPaise: number;
}

export interface NormalizedChatbotBill {
  schemaVersion: string;
  billType: BillJsonType;
  supplierName: string;
  supplierGstin: string;
  supplierAddress: string;
  supplierStateCode: string;
  buyerName: string;
  buyerGstin: string;
  invoiceNumber: string;
  invoiceDate: string;
  placeOfSupplyStateCode: string;
  reverseCharge: boolean;
  lines: NormalizedBillLinePaise[];
  chargesPaise: Array<{ label: string; amountPaise: number; gstRateBp: number }>;
  roundOffPaise: number;
  grandTotalPaise: number;
  notes: string;
  confidence: Record<string, number>;
}

export function decimalTextToPaise(val: string | number | null | undefined): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val * 100) : 0;
  }
  const cleaned = String(val).replace(/[₹$,\s]/g, '').trim();
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return 0;
  const neg = cleaned.startsWith('-');
  const unsigned = neg ? cleaned.slice(1) : cleaned;
  const [wholeStr, fracStr = ''] = unsigned.split('.');
  const whole = parseInt(wholeStr, 10) || 0;
  const paddedFrac = (fracStr + '000').slice(0, 3);
  const twoDigits = parseInt(paddedFrac.slice(0, 2), 10) || 0;
  const thirdDigit = parseInt(paddedFrac[2], 10) || 0;
  const paise = whole * 100 + twoDigits + (thirdDigit >= 5 ? 1 : 0);
  return neg ? -paise : paise;
}

export function decimalTextToQtyMilli(val: string | number | null | undefined): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val * 1000) : 0;
  }
  const cleaned = String(val).replace(/[,\s]/g, '').trim();
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return 0;
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed * 1000) : 0;
}

export function generateChatbotBillPrompt(opts: {
  language?: 'en' | 'hi';
  optionalPartyHints?: string[];
} = {}): string {
  const lang = opts.language || 'en';
  const templateObj: LekhaProBillJsonRaw = {
    schemaVersion: BILL_JSON_SCHEMA_VERSION,
    billType: 'purchase',
    supplier: { name: null, gstin: null, address: null, stateCode: null },
    buyer: { name: null, gstin: null, stateCode: null },
    invoiceNumber: null,
    invoiceDate: null,
    placeOfSupplyStateCode: null,
    reverseCharge: false,
    currency: 'INR',
    lines: [
      {
        lineNo: 1,
        description: null,
        hsnSac: null,
        quantity: null,
        unit: null,
        rate: null,
        discount: '0.00',
        taxableValue: null,
        gstRatePercent: null,
        cgst: '0.00',
        sgst: '0.00',
        igst: '0.00',
        cess: '0.00'
      }
    ],
    additionalCharges: [],
    roundOff: '0.00',
    grandTotal: null,
    amountInWords: null,
    paymentMode: null,
    notes: null,
    confidence: { supplierName: 0.9, invoiceNumber: 0.9, invoiceDate: 0.9, grandTotal: 0.9 }
  };

  const partyHintLine =
    opts.optionalPartyHints && opts.optionalPartyHints.length > 0
      ? `
Known party names (only match if clearly printed on the bill): ${opts.optionalPartyHints.slice(0, 25).join(', ')}`
      : '';

  if (lang === 'hi') {
    return [
      'संलग्न बिल से सभी विवरण निकालें और केवल नीचे दिए गए सटीक JSON प्रारूप में उत्तर दें (कोई अतिरिक्त व्याख्या न लिखें)।',
      '1. जो जानकारी बिल पर स्पष्ट न हो उसे null रखें। कभी अनुमान न लगाएं।',
      '2. तिथि YYYY-MM-DD में और राशियाँ बिना कॉमा के दशमलव स्ट्रिंग में लिखें (जैसे "1250.50")।',
      partyHintLine,
      JSON.stringify(templateObj)
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    'Extract all invoice details from the attached bill and reply with ONLY valid JSON matching this exact template (no markdown, no explanation).',
    '1. If any field cannot be read clearly, use null. Never guess and never invent a GSTIN.',
    '2. Format dates as YYYY-MM-DD and write money/quantities as plain decimal strings without commas (e.g. "1250.50").',
    partyHintLine,
    JSON.stringify(templateObj)
  ]
    .filter(Boolean)
    .join('\n');
}
