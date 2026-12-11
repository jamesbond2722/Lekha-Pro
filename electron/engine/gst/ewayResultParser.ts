/**
 * LekhaPro: Phase 7B-1 — NIC E-Way Bill Portal Result Parser (JSON, CSV, XLSX)
 * Parses portal result downloads into normalized rows with docNo, docDate,
 * userGstin, ewayBillNo, ewayBillDate, validUpto, and error details.
 * Rule: Strictly <= 300 lines.
 */

import { parseXlsxWorkbookBuffer } from '../xlsxReader';

export interface ParsedEwayResultRow {
  rowNumber: number;
  docNo: string;
  docDateIso: string;
  userGstin: string;
  status: 'SUCCESS' | 'FAILED';
  ewayBillNo: string;
  ewayBillDate: string;
  validUpto: string;
  errorCode: string;
  errorMessage: string;
}

export function normalizeEwayDateIso(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const datePart = s.split(/[T\s]/)[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  const dmy = datePart.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return '';
}

export function normalizeEwayTimestampIso(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s;
  const dmyTime = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (dmyTime) {
    let hh = parseInt(dmyTime[4], 10);
    const mm = dmyTime[5];
    const ss = dmyTime[6] || '00';
    const ampm = (dmyTime[7] || '').toUpperCase();
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;
    return `${dmyTime[3]}-${dmyTime[2].padStart(2, '0')}-${dmyTime[1].padStart(2, '0')}T${String(hh).padStart(2, '0')}:${mm}:${ss}+05:30`;
  }
  const isoOnly = normalizeEwayDateIso(s);
  return isoOnly ? `${isoOnly}T23:59:00+05:30` : s;
}

function pickField(obj: Record<string, any>, keys: string[]): string {
  const lowerMap = new Map<string, any>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.toLowerCase().replace(/[^a-z0-9]/g, ''), v);
  }
  for (const k of keys) {
    const val = lowerMap.get(k.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function mapObjectRow(obj: Record<string, any>, idx: number): ParsedEwayResultRow {
  const docNo = pickField(obj, ['docNo', 'documentNo', 'invoiceNo', 'doc_no', 'invNo']);
  const docDateRaw = pickField(obj, ['docDate', 'documentDate', 'invoiceDate', 'doc_date']);
  const userGstin = pickField(obj, ['userGstin', 'fromGstin', 'supplierGstin', 'gstin']).toUpperCase();
  const ewayBillNo = pickField(obj, ['ewayBillNo', 'ewbNo', 'eWayBillNumber', 'eway_bill_no']).replace(/\s+/g, '');
  const ewayBillDateRaw = pickField(obj, ['ewayBillDate', 'ewbDate', 'generatedDate', 'eway_bill_date']);
  const validUptoRaw = pickField(obj, ['validUpto', 'validUntil', 'validity', 'eway_valid_upto']);
  const errorCode = pickField(obj, ['errorCode', 'errCode', 'error_code']);
  const errorMessage = pickField(obj, ['errorMessage', 'errorDesc', 'error', 'alert', 'remarks']);
  const rawStatus = pickField(obj, ['status']).toUpperCase();

  const isSuccess = Boolean(ewayBillNo && /^[0-9]{12}$/.test(ewayBillNo)) && rawStatus !== 'FAILED' && rawStatus !== 'ERROR';

  return {
    rowNumber: idx + 1,
    docNo,
    docDateIso: normalizeEwayDateIso(docDateRaw),
    userGstin,
    status: isSuccess ? 'SUCCESS' : 'FAILED',
    ewayBillNo,
    ewayBillDate: normalizeEwayTimestampIso(ewayBillDateRaw) || normalizeEwayDateIso(docDateRaw),
    validUpto: normalizeEwayTimestampIso(validUptoRaw),
    errorCode,
    errorMessage
  };
}

function parseCsvText(text: string): Record<string, any>[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const splitCsv = (line: string) => {
    const cells: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };
  const headers = splitCsv(lines[0]);
  return lines.slice(1).map((ln) => {
    const vals = splitCsv(ln);
    const row: Record<string, any> = {};
    headers.forEach((h, i) => { row[h] = vals[i] ?? ''; });
    return row;
  });
}

export function parseEwayPortalResultFile(params: {
  content: string;
  fileName?: string;
  isBase64?: boolean;
}): ParsedEwayResultRow[] {
  const rawContent = (params.content || '').trim();
  if (!rawContent) {
    throw new Error('The uploaded E-Way Bill portal result file is empty.');
  }

  const ext = (params.fileName || '').toLowerCase();
  let objects: Record<string, any>[] = [];

  if (ext.endsWith('.xlsx') || params.isBase64) {
    try {
      const buf = Buffer.from(rawContent, 'base64');
      const wb = parseXlsxWorkbookBuffer(buf);
      const firstSheet = wb.sheets?.[0];
      if (!wb.success || !firstSheet || firstSheet.rows.length < 1) {
        throw new Error(wb.error || 'Excel result file contains no data rows.');
      }
      const headers = (firstSheet.headers || []).map((h: string) => String(h || '').trim());
      objects = firstSheet.rows.map((r: string[]) => {
        const obj: Record<string, any> = {};
        headers.forEach((h: string, i: number) => { obj[h] = r[i] ?? ''; });
        return obj;
      });
    } catch (err) {
      throw new Error(`Could not read Excel result file: ${err instanceof Error ? err.message : String(err)}`);
    }
  } else if (ext.endsWith('.csv') || (!rawContent.startsWith('{') && !rawContent.startsWith('['))) {
    objects = parseCsvText(rawContent);
    if (objects.length === 0) {
      throw new Error('Could not parse E-Way Bill result file as valid JSON or CSV.');
    }
  } else {
    let parsed: any;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      throw new Error('Corrupt JSON file: could not parse the E-Way Bill portal result.');
    }
    if (Array.isArray(parsed)) {
      objects = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const arr = parsed.results || parsed.billLists || parsed.data || parsed.ewayBills;
      objects = Array.isArray(arr) ? arr : [parsed];
    }
  }

  const rows = objects
    .filter((o) => o && typeof o === 'object')
    .map((o, i) => mapObjectRow(o, i))
    .filter((r) => r.docNo || r.ewayBillNo || r.errorCode || r.errorMessage);

  if (rows.length === 0) {
    throw new Error('No E-Way Bill result rows found in the uploaded file.');
  }
  return rows;
}
