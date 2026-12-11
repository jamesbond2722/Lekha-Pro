import { describe, expect, test } from 'vitest';
import { crossCheckQr, parseEInvoiceQr } from '../../src/extract/qr.ts';
import { mk } from '../../src/extract/fieldUtil.ts';
import { G1, G2 } from './mini.ts';

const b64 = (s: string): string => btoa(String.fromCharCode(...new TextEncoder().encode(s))).split('+').join('-').split('/').join('_').split('=').join('');
const token = (inner: object | string, raw = false): string => {
  const data = typeof inner === 'string' ? inner : JSON.stringify(inner);
  return b64('{"alg":"RS256"}') + '.' + b64(JSON.stringify({ data, iss: 'NIC' })) + '.' + (raw ? '' : 'c2ln');
};
const INNER = { SellerGstin: G1, BuyerGstin: G2, DocNo: 'INV/26-27/6792', DocTyp: 'INV', DocDt: '22/09/2026', TotInvVal: 11800.5, Irn: 'AB'.repeat(32) };

describe('QR (no signature check; field names UNVERIFIED)', () => {
  test('reads a token with a nested data string', () => {
    const q = parseEInvoiceQr(token(INNER))!;
    expect(q.sellerGstin).toBe(G1); expect(q.buyerGstin).toBe(G2); expect(q.docNo).toBe('INV/26-27/6792');
    expect(q.docDate).toBe('2026-09-22'); expect(q.totalPaise).toBe(1180050); expect(q.irn).toBe('ab'.repeat(32));
  });
  test('total is read from the text, never as a float (0.1 + 0.2 style numbers)', () => {
    expect(parseEInvoiceQr(token('{"TotInvVal":0.30,"DocNo":"1"}'))!.totalPaise).toBe(30);
    expect(parseEInvoiceQr(token('{"TotInvVal":1234567.89,"DocNo":"1"}'))!.totalPaise).toBe(123456789);
  });
  test('plain JSON text and garbage', () => {
    expect(parseEInvoiceQr(JSON.stringify({ data: INNER }))!.docNo).toBe('INV/26-27/6792');
    expect(parseEInvoiceQr('hello')).toBeNull();
    expect(parseEInvoiceQr('')).toBeNull();
    expect(parseEInvoiceQr('a.b.c')).toBeNull();
    expect(parseEInvoiceQr(token('not json'))).toBeNull();
    expect(parseEInvoiceQr('{"x":1}')).toBeNull();
  });
  test('a bad date in the QR is dropped, not guessed', () => {
    expect(parseEInvoiceQr(token({ ...INNER, DocDt: '31/02/2026' }))!.docDate).toBeUndefined();
  });
  test('agreement raises confidence; disagreement is a conflict with a block issue', () => {
    const q = parseEInvoiceQr(token(INNER));
    const ok = crossCheckQr(q, { invoiceNo: mk('INV/26-27/6792', 0.7, 'low'), supplierGstin: mk(G1, 0.9, 'ok') });
    expect(ok.agreed).toEqual(['invoiceNo', 'supplierGstin']); expect(ok.fields.invoiceNo!.confidence).toBeGreaterThan(0.9); expect(ok.fields.invoiceNo!.status).toBe('ok');
    const bad = crossCheckQr(q, { invoiceNo: mk('INV/26-27/9999', 0.9, 'ok'), invoiceDate: mk('2026-09-22', 0.9, 'ok') });
    expect(bad.fields.invoiceNo!.status).toBe('conflict'); expect(bad.fields.invoiceNo!.value).toBeNull();
    expect(bad.issues.map((i) => i.code)).toEqual(['QR_MISMATCH']); expect(bad.issues[0]!.severity).toBe('block');
    expect(bad.fields.invoiceDate!.status).toBe('ok');
  });
  test('a missing printed value is never filled from the QR; no QR changes nothing', () => {
    const q = parseEInvoiceQr(token(INNER));
    const r = crossCheckQr(q, { invoiceNo: mk<string>(null, 0, 'missing') });
    expect(r.fields.invoiceNo!.value).toBeNull();
    const n = crossCheckQr(null, { invoiceNo: mk('1', 0.9, 'ok') });
    expect(n.fields.invoiceNo!.value).toBe('1'); expect(n.issues).toEqual([]);
  });
});
