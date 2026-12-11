import type { Field, Paise, ScanInvoice } from '../../../scan-engine/src/core/types';
import { rupeesToPaise } from '../../utils/formatters';

export interface DecodedEinvoiceQr {
  sellerGstin: string;
  buyerGstin: string;
  docNo: string;
  docTyp: string;
  docDtIso: string;
  totInvValPaise: Paise;
  itemCnt: number;
  mainHsnCode: string;
  irn: string;
  irnDt: string;
  rawPayload: Record<string, unknown>;
}

export interface QrMergeConflict {
  field: string;
  ocrValue: string;
  qrValue: string;
}

function decodeBase64UrlToUtf8(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf8');
  }
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

/** Converts IRP date "DD/MM/YYYY" or "DD-MM-YYYY" to ISO "YYYY-MM-DD". */
export function parseIrpDateToIso(raw: string): string {
  const trimmed = (raw || '').trim();
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return '';
}

/**
 * Decodes an Indian GST IRP signed e-invoice QR JWT token completely offline.
 * The JWT has 3 dot-separated parts (header.payload.signature). The payload's
 * `data` field holds either a JSON string or an object with SellerGstin,
 * BuyerGstin, DocNo, DocTyp, DocDt, TotInvVal, ItemCnt, MainHsnCode, Irn, IrnDt.
 */
export function decodeSignedEinvoiceQrToken(token: string): DecodedEinvoiceQr | null {
  const trimmed = (token || '').trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3) return null;

  let outer: Record<string, unknown>;
  try {
    outer = JSON.parse(decodeBase64UrlToUtf8(parts[1])) as Record<string, unknown>;
  } catch {
    return null;
  }

  let dataObj: Record<string, unknown> = outer;
  if (typeof outer.data === 'string') {
    try {
      dataObj = JSON.parse(outer.data) as Record<string, unknown>;
    } catch {
      return null;
    }
  } else if (outer.data && typeof outer.data === 'object') {
    dataObj = outer.data as Record<string, unknown>;
  }

  const sellerGstin = String(dataObj.SellerGstin || dataObj.sellerGstin || '').trim().toUpperCase();
  const buyerGstin = String(dataObj.BuyerGstin || dataObj.buyerGstin || '').trim().toUpperCase();
  const docNo = String(dataObj.DocNo || dataObj.docNo || '').trim();
  const docTyp = String(dataObj.DocTyp || dataObj.DocType || 'INV').trim().toUpperCase();
  const docDtIso = parseIrpDateToIso(String(dataObj.DocDt || dataObj.DocDate || ''));
  const rawTotal = dataObj.TotInvVal ?? dataObj.TotalInvVal ?? 0;
  const totInvValPaise = typeof rawTotal === 'number' || typeof rawTotal === 'string'
    ? rupeesToPaise(rawTotal)
    : 0;
  const itemCnt = Math.max(0, Math.round(Number(dataObj.ItemCnt ?? 0) || 0));
  const mainHsnCode = String(dataObj.MainHsnCode || '').trim();
  const irn = String(dataObj.Irn || '').trim();
  const irnDt = String(dataObj.IrnDt || dataObj.IrnDate || '').trim();

  if (!sellerGstin || !docNo || !irn) return null;

  return {
    sellerGstin,
    buyerGstin,
    docNo,
    docTyp,
    docDtIso,
    totInvValPaise,
    itemCnt,
    mainHsnCode,
    irn,
    irnDt,
    rawPayload: dataObj,
  };
}

function qrField<T>(value: T, raw?: string): Field<T> {
  return { value, confidence: 1, status: 'ok', raw: raw ?? String(value) };
}

/**
 * Merges decoded e-invoice QR values into a ScanInvoice.
 * Where QR and OCR disagree, QR wins with confidence 1 and the disagreement is returned as a conflict.
 */
export function mergeQrIntoScanInvoice(
  invoice: ScanInvoice,
  qr: DecodedEinvoiceQr
): { invoice: ScanInvoice; conflicts: QrMergeConflict[] } {
  const next: ScanInvoice = JSON.parse(JSON.stringify(invoice));
  const conflicts: QrMergeConflict[] = [];

  const recordConflict = (field: string, ocrVal: string | null | undefined, qrVal: string) => {
    const o = (ocrVal || '').trim().toUpperCase();
    const q = qrVal.trim().toUpperCase();
    if (o && q && o !== q) {
      conflicts.push({ field, ocrValue: ocrVal || '', qrValue: qrVal });
    }
  };

  recordConflict('supplierGstin', next.supplier.gstin.value, qr.sellerGstin);
  next.supplier.gstin = qrField(qr.sellerGstin);
  if (qr.sellerGstin.length >= 2) {
    next.supplier.stateCode = qrField(qr.sellerGstin.slice(0, 2));
  }
  if (qr.sellerGstin.length === 15) {
    next.supplier.pan = qrField(qr.sellerGstin.slice(2, 12));
  }

  if (qr.buyerGstin) {
    recordConflict('buyerGstin', next.buyer.gstin.value, qr.buyerGstin);
    next.buyer.gstin = qrField(qr.buyerGstin);
    if (qr.buyerGstin.length >= 2) {
      next.buyer.stateCode = qrField(qr.buyerGstin.slice(0, 2));
      next.placeOfSupplyState = qrField(qr.buyerGstin.slice(0, 2));
    }
  }

  recordConflict('invoiceNo', next.invoiceNo.value, qr.docNo);
  next.invoiceNo = qrField(qr.docNo);

  if (qr.docDtIso) {
    recordConflict('invoiceDate', next.invoiceDate.value, qr.docDtIso);
    next.invoiceDate = qrField(qr.docDtIso);
  }

  if (qr.totInvValPaise > 0) {
    const ocrTotal = next.totals.grandTotal.value;
    if (ocrTotal !== null && ocrTotal !== qr.totInvValPaise) {
      conflicts.push({
        field: 'grandTotal',
        ocrValue: String(ocrTotal),
        qrValue: String(qr.totInvValPaise),
      });
    }
    next.totals.grandTotal = qrField(qr.totInvValPaise, (qr.totInvValPaise / 100).toFixed(2));
  }

  next.irn = qrField(qr.irn);
  if (qr.docTyp === 'CRN') next.kind = 'credit_note';
  else if (qr.docTyp === 'DBN') next.kind = 'debit_note';
  else next.kind = 'tax_invoice';

  if (next.supplier.stateCode.value && next.placeOfSupplyState.value) {
    next.taxMode = next.supplier.stateCode.value === next.placeOfSupplyState.value ? 'intra' : 'inter';
  }

  for (const c of conflicts) {
    next.issues.push({
      code: 'QR_OVERRIDDEN_OCR',
      severity: 'warn',
      field: c.field,
      message: `E-Invoice QR replaced OCR reading for ${c.field} (QR: ${c.qrValue}, OCR: ${c.ocrValue}).`,
    });
  }

  return { invoice: next, conflicts };
}

/**
 * Attempts to detect a signed e-invoice QR code on an HTMLImageElement or HTMLCanvasElement
 * using Chromium's built-in BarcodeDetector first, then jsQR (at 1x and 2x upscale) offline.
 */
export async function scanCanvasForEinvoiceQr(canvas: HTMLCanvasElement): Promise<DecodedEinvoiceQr | null> {
  const tryDecodeRaw = (rawText: string): DecodedEinvoiceQr | null => decodeSignedEinvoiceQrToken(rawText);

  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      const Detector = (window as any).BarcodeDetector;
      const detector = new Detector({ formats: ['qr_code'] });
      const hits = await detector.detect(canvas);
      for (const hit of hits || []) {
        const decoded = tryDecodeRaw(String(hit?.rawValue || ''));
        if (decoded) return decoded;
      }
    } catch (err) {
      console.warn('[qrReader] BarcodeDetector scan skipped:', err instanceof Error ? err.message : String(err));
    }
  }

  try {
    const jsqrMod: any = await import('jsqr');
    const jsQR = jsqrMod.default || jsqrMod;
    if (typeof jsQR !== 'function') return null;

    const scales = [1, 2];
    for (const scale of scales) {
      const targetCanvas = scale === 1 ? canvas : document.createElement('canvas');
      if (scale > 1) {
        targetCanvas.width = Math.min(3200, canvas.width * scale);
        targetCanvas.height = Math.min(3200, canvas.height * scale);
        const upCtx = targetCanvas.getContext('2d');
        if (!upCtx) continue;
        upCtx.drawImage(canvas, 0, 0, targetCanvas.width, targetCanvas.height);
      }
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) continue;
      const imgData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
      const found = jsQR(imgData.data, imgData.width, imgData.height);
      if (found?.data) {
        const decoded = tryDecodeRaw(found.data);
        if (decoded) return decoded;
      }
    }
  } catch (err) {
    console.warn('[qrReader] jsQR fallback unavailable:', err instanceof Error ? err.message : String(err));
  }

  return null;
}
