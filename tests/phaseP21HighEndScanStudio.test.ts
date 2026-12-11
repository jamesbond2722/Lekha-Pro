/**
 * LekhaPro: Phase P21 — High-End Scan Studio (QR Fast Path, PaddleOCR Fallback, Batch Queue) Tests
 */

import { describe, it, expect } from 'vitest';
import { checkPaddleOcrReady } from '../electron/engine/ai/paddleOcrAdapter';
import { applyEinvoiceQrFastPath } from '../src/components/scan/qrFastPath';

function makeFakeIrpJwt(data: Record<string, unknown>): string {
  const b64 = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  return `${b64({ alg: 'RS256' })}.${b64({ data: JSON.stringify(data) })}.sig`;
}

describe('Phase P21: High-End Scan Studio', () => {
  it('gracefully falls back when optional PaddleOCR ONNX packages/models are absent', () => {
    const status = checkPaddleOcrReady('/nonexistent/ocr/dir');
    expect(status.available).toBe(false);
    expect(status.reason).toMatch(/Tesseract/i);
  });

  it('applies Layer-0 e-Invoice QR fast path and detects OCR-vs-QR conflicts', () => {
    const token = makeFakeIrpJwt({
      SellerGstin: '29ABCDE1234F1Z5',
      BuyerGstin: '29ZZZZZ9999Z1Z5',
      DocNo: 'INV-2026-099',
      DocTyp: 'INV',
      DocDt: '15/04/2026',
      TotInvVal: 11800,
      ItemCnt: 2,
      MainHsnCode: '3917',
      Irn: 'abc123irn',
      IrnDt: '2026-04-15 10:00:00'
    });

    const baseInvoice: any = {
      supplier: { name: { value: 'Sharma Traders' }, gstin: { value: '29WRONG1234F1Z5' } },
      invoiceNo: { value: 'INV-2026-099' },
      invoiceDate: { value: '2026-04-15' },
      totals: { grandTotal: { value: 1180000 } },
      lines: []
    };

    const res = applyEinvoiceQrFastPath(baseInvoice, token);
    expect(res.matched).toBe(true);
    expect(res.invoice.supplier.gstin.value).toBe('29ABCDE1234F1Z5');
    expect(res.conflicts.length).toBe(1);
    expect(res.conflicts[0].field).toBe('Supplier GSTIN');
  });
});
