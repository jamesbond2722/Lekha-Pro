/**
 * LekhaPro: Phase 5B — NIC IRP Bulk Result File Parser (JSON, XLSX & CSV)
 * Parses real portal result downloads into normalized rows, extracting
 * DocNo, DocDate, DocType, SellerGstin, TotInvVal, Irn, AckNo, AckDate,
 * SignedQRCode (including JWT payload decoding), and ErrorDetails.
 * Rule: Strictly <= 300 lines.
 */

import { parseXlsxWorkbookBuffer } from '../xlsxReader';

export interface ParsedPortalResultRow {
  rowNumber: number;
  docNo: string;
  docDateIso: string;
  voucherType: 'Sales' | 'Credit Note' | 'Debit Note';
  sellerGstin: string;
  totInvValRupees: number | null;
  status: 'SUCCESS' | 'FAILED';
  irn: string;
  ackNo: string;
  ackDate: string;
  signedQrCode: string;
  errorCode: string;
  errorMessage: string;
}

export function normalizePortalDocType(raw?: string | null): 'Sales' | 'Credit Note' | 'Debit Note' {
  const clean = String(raw || '').trim().toUpperCase();
  if (clean === 'CRN' || clean === 'CNT' || clean.includes('CREDIT')) return 'Credit Note';
  if (clean === 'DBN' || clean === 'DNT' || clean.includes('DEBIT')) return 'Debit Note';
  return 'Sales';
}

export function normalizePortalDateToIso(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const datePart = s.split(/[T\s]/)[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  const dmy = datePart.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return '';
}

function decodeSignedQrClaims(jwt?: string | null): Record<string, any> | null {
  const token = String(jwt || '').trim();
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    if (decoded && typeof decoded.data === 'string') {
      return JSON.parse(decoded.data);
    }
    return decoded && typeof decoded === 'object' ? decoded : null;
  } catch {
    return null;
  }
}

function mapJsonObjectRow(obj: Record<string, any>, idx: number): ParsedPortalResultRow {
  const docDtls = obj.DocDtls && typeof obj.DocDtls === 'object' ? obj.DocDtls : {};
  const qrClaims = decodeSignedQrClaims(obj.SignedQRCode || obj.signedQrCode || obj.QrCode);

  const docNo = String(
    docDtls.No ?? obj.DocNo ?? obj.docNo ?? obj.DocumentNumber ?? obj.InvoiceNo ?? qrClaims?.DocNo ?? ''
  ).trim();
  const rawDate = String(
    docDtls.Dt ?? obj.DocDt ?? obj.docDate ?? obj.DocumentDate ?? obj.InvoiceDate ?? qrClaims?.DocDt ?? ''
  ).trim();
  const rawTyp = String(
    docDtls.Typ ?? obj.DocTyp ?? obj.docType ?? obj.DocumentType ?? qrClaims?.DocTyp ?? 'INV'
  ).trim();
  const sellerGstin = String(
    obj.SellerGstin ?? obj.SupGstin ?? obj.Gstin ?? obj.SellerDtls?.Gstin ?? qrClaims?.SellerGstin ?? ''
  ).trim().toUpperCase();

  const rawVal = obj.TotInvVal ?? obj.TotalInvoiceValue ?? obj.ValDtls?.TotInvVal ?? qrClaims?.TotInvVal;
  const totInvValRupees = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '' && Number.isFinite(Number(rawVal))
    ? Number(rawVal)
    : null;

  const irn = String(obj.Irn ?? obj.IRN ?? qrClaims?.Irn ?? '').trim();
  const ackNo = obj.AckNo !== undefined && obj.AckNo !== null ? String(obj.AckNo).trim() : '';
  const ackDate = obj.AckDt !== undefined && obj.AckDt !== null ? String(obj.AckDt).trim() : '';
  const signedQrCode = String(obj.SignedQRCode ?? obj.signedQrCode ?? '').trim();

  const errList = Array.isArray(obj.ErrorDetails) ? obj.ErrorDetails : [];
  const firstErr = errList[0] || {};
  const errorCode = String(firstErr.ErrorCode ?? obj.ErrorCode ?? obj.errorCode ?? '').trim();
  const errorMessage = errList.length > 0
    ? errList.map((e: any) => String(e.ErrorMessage || e.Message || '').trim()).filter(Boolean).join('; ')
    : String(obj.ErrorMessage ?? obj.errorMessage ?? obj.Remarks ?? '').trim();

  const rawStatus = String(obj.Status ?? obj.status ?? '').trim().toUpperCase();
  const isSuccess = Boolean(irn) && rawStatus !== '0' && rawStatus !== 'FAIL' && rawStatus !== 'FAILED' && rawStatus !== 'ERROR' && !errorCode;

  return {
    rowNumber: idx + 1,
    docNo,
    docDateIso: normalizePortalDateToIso(rawDate),
    voucherType: normalizePortalDocType(rawTyp),
    sellerGstin,
    totInvValRupees,
    status: isSuccess ? 'SUCCESS' : 'FAILED',
    irn,
    ackNo,
    ackDate,
    signedQrCode,
    errorCode,
    errorMessage
  };
}

function parseDelimitedLine(line: string, sep: ',' | '	'): string[] {
  if (sep === '	') return line.split('	').map((c) => c.trim());
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function mapTabularRows(headers: string[], rows: string[][]): ParsedPortalResultRow[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const idxOf = (aliases: string[]) => headers.findIndex((h) => aliases.includes(norm(h)));

  const cDocNo = idxOf(['docno', 'documentno', 'documentnumber', 'invoiceno', 'invoicenumber']);
  const cDocDt = idxOf(['docdt', 'docdate', 'documentdate', 'invoicedate']);
  const cDocTyp = idxOf(['doctyp', 'doctype', 'documenttype', 'type']);
  const cGstin = idxOf(['sellergstin', 'supgstin', 'gstin', 'suppliergstin']);
  const cVal = idxOf(['totinvval', 'totalinvoicevalue', 'totalvalue', 'invoicevalue', 'amount']);
  const cIrn = idxOf(['irn']);
  const cAckNo = idxOf(['ackno', 'acknowledgementno', 'acknowledgmentno']);
  const cAckDt = idxOf(['ackdt', 'ackdate', 'acknowledgementdate', 'acknowledgmentdate']);
  const cQr = idxOf(['signedqrcode', 'qrcode', 'signedqr']);
  const cStatus = idxOf(['status', 'irnstatus']);
  const cErrCode = idxOf(['errorcode', 'errcode']);
  const cErrMsg = idxOf(['errormessage', 'errordesc', 'remarks', 'reason', 'error']);

  if (cDocNo < 0 && cIrn < 0) {
    throw new Error('Could not parse portal result file: missing Document Number or IRN columns.');
  }

  return rows
    .filter((r) => r.some((cell) => cell.trim().length > 0))
    .map((r, idx) =>
      mapJsonObjectRow(
        {
          DocNo: cDocNo >= 0 ? r[cDocNo] : '',
          DocDt: cDocDt >= 0 ? r[cDocDt] : '',
          DocTyp: cDocTyp >= 0 ? r[cDocTyp] : 'INV',
          SellerGstin: cGstin >= 0 ? r[cGstin] : '',
          TotInvVal: cVal >= 0 ? r[cVal] : '',
          Irn: cIrn >= 0 ? r[cIrn] : '',
          AckNo: cAckNo >= 0 ? r[cAckNo] : '',
          AckDt: cAckDt >= 0 ? r[cAckDt] : '',
          SignedQRCode: cQr >= 0 ? r[cQr] : '',
          Status: cStatus >= 0 ? r[cStatus] : '',
          ErrorCode: cErrCode >= 0 ? r[cErrCode] : '',
          ErrorMessage: cErrMsg >= 0 ? r[cErrMsg] : ''
        },
        idx
      )
    );
}

export function parseEinvoicePortalResultFile(input: {
  content: string;
  fileName?: string;
  isBase64?: boolean;
}): ParsedPortalResultRow[] {
  const raw = (input.content || '').trim();
  if (!raw) {
    throw new Error('Portal result file is empty.');
  }

  const lowerName = (input.fileName || '').toLowerCase();
  if (lowerName.endsWith('.xlsx') || input.isBase64) {
    const buf = Buffer.from(raw, 'base64');
    const wb = parseXlsxWorkbookBuffer(buf);
    if (!wb.success || wb.sheets.length === 0) {
      throw new Error(wb.error || 'Could not read Excel (.xlsx) portal result file.');
    }
    const sheet = wb.sheets[0];
    if (sheet.rows.length === 0) {
      throw new Error('Portal result Excel file contains no invoice rows.');
    }
    return mapTabularRows(sheet.headers, sheet.rows);
  }

  const stripped = raw.replace(/^﻿/, '').trim();
  if (stripped.startsWith('{') || stripped.startsWith('[')) {
    let parsed: any;
    try {
      parsed = JSON.parse(stripped);
    } catch {
      throw new Error('Could not parse portal result file: invalid or corrupted JSON.');
    }

    let list: any[] = [];
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.results)) list = parsed.results;
      else if (Array.isArray(parsed.data)) list = parsed.data;
      else if (Array.isArray(parsed.SuccessList) || Array.isArray(parsed.ErrorList) || Array.isArray(parsed.SucessList)) {
        list = [...(parsed.SuccessList || parsed.SucessList || []), ...(parsed.ErrorList || [])];
      } else if (parsed.Irn || parsed.DocDtls || parsed.DocNo || parsed.ErrorDetails) {
        list = [parsed];
      }
    }

    if (list.length === 0) {
      throw new Error('Portal result JSON contains no invoice records.');
    }
    return list.map((item, idx) => mapJsonObjectRow(item || {}, idx));
  }

  const lines = stripped.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('Portal result file is empty or has no data rows.');
  }
  const sep: ',' | '	' = lines[0].includes('	') ? '	' : ',';
  const headers = parseDelimitedLine(lines[0], sep);
  const rows = lines.slice(1).map((l) => parseDelimitedLine(l, sep));
  return mapTabularRows(headers, rows);
}
