// src/extract/qr.ts
// Reads an e-invoice QR text WITHOUT checking any signature. UNVERIFIED: the field names below
// (SellerGstin, BuyerGstin, DocNo, DocDt as DD/MM/YYYY, TotInvVal, Irn) follow the e-invoice schema as far as known;
// check them against a real QR in step A (Antigravity). The QR never overrules the print silently.
import type { Field, Issue, IsoDate } from '../core/types.ts';
import { isValidDate } from '../core/dates.ts';
import { parseMoney } from '../core/money.ts';
import { cleanId } from './gstBasics.ts';
import { issue, mk } from './fieldUtil.ts';

export interface EInvoiceQr { sellerGstin?: string; buyerGstin?: string; docNo?: string; docDate?: IsoDate; totalPaise?: number; irn?: string; docType?: string }

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64decode(s: string): string | null {
  const t = s.split('-').join('+').split('_').join('/').split('=').join('');
  const bytes: number[] = [];
  let acc = 0, bits = 0;
  for (const c of t) {
    const v = B64.indexOf(c);
    if (v < 0) return null;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 0xff); acc &= (1 << bits) - 1; }
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)); } catch { return null; }
}
/** The digits of a JSON number exactly as written (no float), e.g. '"TotInvVal":11800.5' gives '11800.5'. */
function rawNumber(json: string, key: string): string | null {
  const at = json.indexOf('"' + key + '"');
  if (at < 0) return null;
  let i = json.indexOf(':', at) + 1;
  while (json[i] === ' ') i++;
  let out = '';
  while (i < json.length && '0123456789.-'.includes(json[i] as string)) out += json[i++];
  return out === '' ? null : out;
}
function str(o: unknown, k: string): string | undefined {
  const v = (o as Record<string, unknown>)[k];
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined;
}

export function parseEInvoiceQr(text: string): EInvoiceQr | null {
  const t = text.trim();
  const parts = t.split('.');
  let payload: string | null = null;
  if (parts.length === 3 && parts[1]) payload = b64decode(parts[1] as string);
  else if (t.startsWith('{')) payload = t;
  if (payload === null) return null;
  let obj: unknown;
  try { obj = JSON.parse(payload); } catch { return null; }
  if (typeof obj !== 'object' || obj === null) return null;
  let inner: unknown = obj, innerText = payload;
  const data = (obj as Record<string, unknown>).data;
  if (typeof data === 'string') { try { inner = JSON.parse(data); innerText = data; } catch { return null; } }
  else if (typeof data === 'object' && data !== null) { inner = data; innerText = JSON.stringify(data); }
  const out: EInvoiceQr = {};
  const sg = str(inner, 'SellerGstin'), bg = str(inner, 'BuyerGstin'), dn = str(inner, 'DocNo'), dd = str(inner, 'DocDt'), irn = str(inner, 'Irn');
  if (sg) out.sellerGstin = cleanId(sg);
  if (bg) out.buyerGstin = cleanId(bg);
  if (dn) out.docNo = dn;
  const dty = str(inner, 'DocTyp'); if (dty) out.docType = dty;
  if (irn) out.irn = irn.toLowerCase();
  if (dd) {
    const p = dd.split('/');
    if (p.length === 3 && p[0]!.length === 2 && p[1]!.length === 2 && p[2]!.length === 4) {
      const iso = `${p[2]}-${p[1]}-${p[0]}`;
      if (isValidDate(iso)) out.docDate = iso;
    }
  }
  const tv = rawNumber(innerText, 'TotInvVal');
  if (tv !== null) { const m = parseMoney(tv); if (m.paise !== null && m.confidence >= 80) out.totalPaise = m.paise; }
  return Object.keys(out).length > 0 ? out : null;
}

export interface QrPrinted { invoiceNo?: Field<string>; invoiceDate?: Field<IsoDate>; supplierGstin?: Field<string>; buyerGstin?: Field<string>; grandTotal?: Field<number>; irn?: Field<string> }
export interface QrCheck { fields: QrPrinted; issues: Issue[]; agreed: string[]; disagreed: string[] }

/** Agreement raises confidence; disagreement makes the field 'conflict' (value null) with a block issue. Missing printed values are never filled from the QR. */
export function crossCheckQr(qr: EInvoiceQr | null, printed: QrPrinted): QrCheck {
  const out: QrPrinted = { ...printed };
  const issues: Issue[] = [], agreed: string[] = [], disagreed: string[] = [];
  if (!qr) return { fields: out, issues, agreed, disagreed };
  const cmp = <T,>(name: keyof QrPrinted, qv: T | undefined, f: Field<T> | undefined, same: (a: T, b: T) => boolean): void => {
    if (qv === undefined || !f || f.value === null) return;
    if (same(f.value, qv)) {
      agreed.push(name);
      (out as Record<string, unknown>)[name] = { ...f, confidence: Math.min(1, Math.max(f.confidence, 0.9) + 0.05), status: f.status === 'low' ? 'ok' : f.status };
    } else {
      disagreed.push(name);
      (out as Record<string, unknown>)[name] = { ...f, value: null, confidence: 0.2, status: 'conflict', alternatives: [{ value: f.value, confidence: 0.5 }, { value: qv, confidence: 0.5 }] };
      issues.push(issue('QR_MISMATCH', 'block', 'The QR code and the printed ' + name + ' disagree', String(name), 'Check the bill and choose'));
    }
  };
  const eq = <T,>(a: T, b: T): boolean => a === b;
  cmp('invoiceNo', qr.docNo, printed.invoiceNo, (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase());
  cmp('invoiceDate', qr.docDate, printed.invoiceDate, eq);
  cmp('supplierGstin', qr.sellerGstin, printed.supplierGstin, eq);
  cmp('buyerGstin', qr.buyerGstin, printed.buyerGstin, eq);
  cmp('grandTotal', qr.totalPaise, printed.grandTotal, eq);
  cmp('irn', qr.irn, printed.irn, eq);
  return { fields: out, issues, agreed, disagreed };
}
void mk;
