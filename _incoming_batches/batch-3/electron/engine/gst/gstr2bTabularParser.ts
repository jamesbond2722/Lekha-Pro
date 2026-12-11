/**
 * gstr2bTabularParser.ts
 * ---------------------------------------------------------------------------
 * Parse GSTR-2B from `.csv` or `.xlsx` (tabular export from portal or a
 * hand-maintained sheet). Uses the existing `xlsxReader.ts` helper for XLSX.
 *
 * NEVER imports `papaparse` / `xlsx` npm packages. CSV is split manually.
 * All money converted to integer paise. GSTIN mismatch guard identical to the
 * JSON parser.
 * ---------------------------------------------------------------------------
 */
import type { ParsedGstr2b, ParsedGstr2bRecord } from './gstr2bJsonParser';
import type { StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export interface TabularParseInput {
  /** Raw CSV text OR xlsx buffer. Exactly one must be supplied. */
  csvText?: string;
  xlsxBuffer?: Buffer;
  expectedGstin: string;
  filingPeriod: string;
}

function warn(
  code: string,
  title: string,
  message: string,
  citation?: string,
  severity: 'info' | 'warning' | 'danger' = 'warning',
): StatutoryWarning {
  return { code, severity, title, message, citation };
}

function paise(x: unknown): number {
  if (x === null || x === undefined) return 0;
  const s = String(x).replace(/[,\sâ‚¹]/g, '').trim();
  if (s === '' || s === '-') return 0;
  const n = Number(s);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

/**
 * Minimal RFC-4180-ish CSV split that handles quoted fields with embedded
 * commas and doubled quotes. No third-party dependency.
 */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      // swallow
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Trim + normalise header names: lowercase, strip spaces, unify spellings. */
function normHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Map expected logical column -> array of acceptable header names. */
const COLUMN_MAP: Record<string, string[]> = {
  gstin: ['gstin', 'gstinuin', 'suppliergstin'],
  supplierName: ['tradename', 'suppliername', 'legalname', 'supplierlegalname'],
  invoiceNo: ['invoicenumber', 'invoiceno', 'inum'],
  invoiceDate: ['invoicedate', 'invoicedt', 'idt'],
  invoiceType: ['invoicetype', 'invtyp'],
  invoiceValue: ['invoicevalue', 'val', 'invoiceval'],
  taxableValue: ['taxablevalue', 'txval', 'taxableval'],
  igst: ['igst', 'integratedtax', 'iamt'],
  cgst: ['cgst', 'centraltax', 'camt'],
  sgst: ['sgst', 'statetax', 'samt'],
  cess: ['cess', 'csamt'],
  itcAvailable: ['itcavailable', 'itcavl', 'itcavailability'],
};

function mapHeaders(headers: string[]): Record<string, number> {
  const normalised = headers.map(normHeader);
  const result: Record<string, number> = {};
  for (const [logical, acceptables] of Object.entries(COLUMN_MAP)) {
    const idx = normalised.findIndex((h) => acceptables.includes(h));
    if (idx !== -1) result[logical] = idx;
  }
  return result;
}

function rowToRecord(
  row: string[],
  idx: Record<string, number>,
  gstin: string,
  filingPeriod: string,
  warnings: StatutoryWarning[],
): ParsedGstr2bRecord | null {
  const get = (key: string): string => {
    const i = idx[key];
    return i === undefined ? '' : (row[i] ?? '').trim();
  };
  const invoiceNo = get('invoiceNo');
  const invoiceDate = get('invoiceDate');
  if (!invoiceNo || !invoiceDate) {
    warnings.push(warn(
      'GSTR2B_TABULAR_MISSING_FIELDS',
      'Row skipped â€” missing invoice number/date',
      'A tabular row had no invoice number or date and was skipped.',
      'GSTR-2B schema',
      'warning',
    ));
    return null;
  }
  const itcAvailableRaw = get('itcAvailable').toLowerCase();
  const itcAvailable = itcAvailableRaw !== 'no' && itcAvailableRaw !== 'n' && itcAvailableRaw !== '0';
  return {
    gstin: get('gstin') || gstin,
    supplierName: get('supplierName') || null,
    invoiceNo,
    invoiceDate,
    invoiceType: (get('invoiceType') || 'R') as ParsedGstr2bRecord['invoiceType'],
    invoiceValuePaise: paise(get('invoiceValue')),
    taxableValuePaise: paise(get('taxableValue')),
    igstPaise: paise(get('igst')),
    cgstPaise: paise(get('cgst')),
    sgstPaise: paise(get('sgst')),
    cessPaise: paise(get('cess')),
    filingPeriod,
    docSection: 'B2B',
    itcAvailable,
  };
}

function checkGstin(rows: ParsedGstr2bRecord[], expectedGstin: string): StatutoryWarning[] {
  const warnings: StatutoryWarning[] = [];
  for (const r of rows) {
    if (r.gstin && r.gstin !== expectedGstin) {
      warnings.push(warn(
        'GSTR2B_GSTIN_MISMATCH',
        'GSTR-2B GSTIN mismatch',
        `Row for invoice ${r.invoiceNo} carries GSTIN ${r.gstin}, expected ${expectedGstin}.`,
        'Rule 36(4)',
        'danger',
      ));
    }
  }
  return warnings;
}

/**
 * CSV parse entry point.
 */
export function parseGstr2bCsv(input: TabularParseInput): ParsedGstr2b {
  const warnings: StatutoryWarning[] = [];
  if (!input.csvText || input.csvText.trim() === '') {
    return {
      gstin: '',
      returnPeriod: input.filingPeriod,
      generatedOn: null,
      records: [],
      warnings: [warn(
        'GSTR2B_CSV_EMPTY',
        'Empty CSV',
        'CSV text is empty or whitespace only.',
        'GSTR-2B schema',
        'danger',
      )],
    };
  }
  const table = splitCsv(input.csvText);
  if (table.length < 2) {
    return {
      gstin: '',
      returnPeriod: input.filingPeriod,
      generatedOn: null,
      records: [],
      warnings: [warn(
        'GSTR2B_CSV_NO_DATA',
        'No data rows',
        'CSV has a header but no data rows.',
        'GSTR-2B schema',
        'danger',
      )],
    };
  }
  const headers = table[0];
  const idx = mapHeaders(headers);
  if (idx.invoiceNo === undefined || idx.invoiceDate === undefined) {
    return {
      gstin: '',
      returnPeriod: input.filingPeriod,
      generatedOn: null,
      records: [],
      warnings: [warn(
        'GSTR2B_CSV_MISSING_COLUMNS',
        'Required columns missing',
        'CSV must contain invoice number and invoice date columns.',
        'GSTR-2B schema',
        'danger',
      )],
    };
  }
  const records: ParsedGstr2bRecord[] = [];
  for (let r = 1; r < table.length; r++) {
    const rec = rowToRecord(table[r], idx, input.expectedGstin, input.filingPeriod, warnings);
    if (rec) records.push(rec);
  }
  const gstinWarnings = checkGstin(records, input.expectedGstin);
  return {
    gstin: input.expectedGstin,
    returnPeriod: input.filingPeriod,
    generatedOn: null,
    records,
    warnings: [...warnings, ...gstinWarnings],
  };
}

/**
 * XLSX parse entry point. Caller already read the buffer via
 * `electron/engine/xlsxReader.ts` OR passes it here directly. We don't import
 * xlsxReader here to avoid a circular dependency; the caller may call
 * `parseXlsxWorkbookBuffer` and then pass `sheets[0].rows` via
 * `parseGstr2bXlsxSheet`.
 */
export function parseGstr2bXlsxSheet(
  headers: string[],
  dataRows: string[][],
  expectedGstin: string,
  filingPeriod: string,
): ParsedGstr2b {
  const warnings: StatutoryWarning[] = [];
  const idx = mapHeaders(headers);
  if (idx.invoiceNo === undefined || idx.invoiceDate === undefined) {
    return {
      gstin: '',
      returnPeriod: filingPeriod,
      generatedOn: null,
      records: [],
      warnings: [warn(
        'GSTR2B_XLSX_MISSING_COLUMNS',
        'Required columns missing in XLSX',
        'XLSX sheet must contain invoice number and invoice date columns.',
        'GSTR-2B schema',
        'danger',
      )],
    };
  }
  const records: ParsedGstr2bRecord[] = [];
  for (const row of dataRows) {
    const rec = rowToRecord(row, idx, expectedGstin, filingPeriod, warnings);
    if (rec) records.push(rec);
  }
  const gstinWarnings = checkGstin(records, expectedGstin);
  return {
    gstin: expectedGstin,
    returnPeriod: filingPeriod,
    generatedOn: null,
    records,
    warnings: [...warnings, ...gstinWarnings],
  };
}

/**
 * CSV export sanitizer â€” prefix leading formula characters with a single
 * quote to prevent CSV injection in Excel / LibreOffice. Statutory-safe:
 * preserves the visual value but defuses `=`, `+`, `-`, `@`, tab, CR.
 */
export function sanitizeCsvCell(value: string): string {
  if (value == null) return '';
  const s = String(value);
  if (s.length === 0) return s;
  const first = s[0];
  if (first === '=' || first === '+' || first === '-' || first === '@' || first === '\t' || first === '\r') {
    return `'${s}`;
  }
  return s;
}
