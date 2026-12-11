/**
 * statutoryPackParser.ts
 * ---------------------------------------------------------------------------
 * Split from the original statutoryPackImporter.ts (Batch 4). This module
 * contains ONLY the parsing half:
 *   - CSV / XLSX (pre-parsed) / JSON / pasted-text -> StatutoryPackRow[]
 *   - Hash computation
 *   - Header mapping
 *
 * The commit + preview half lives in statutoryPackCommitter.ts.
 * Public API preserved: `parseStatutoryPack` and `splitPackCsv` are identical
 * to Batch 4's originals (zero behaviour change).
 * ---------------------------------------------------------------------------
 */
import { createHash } from 'node:crypto';
import type {
  StatutoryPackKind,
  StatutoryPackRow,
  StatutoryPackSource,
  StatutoryPackWarning,
} from '../../../src/shared/statutoryTypes';

export function splitPackCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else { inQuotes = false; }
      } else { cell += ch; }
    } else if (ch === '"') { inQuotes = true; }
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\r') { /* swallow */ }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else { cell += ch; }
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

function parseRateBp(s: string): number {
  const cleaned = (s ?? '').replace(/[%\s]/g, '');
  if (cleaned === '') return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

function normHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const HSN_HEADERS: Record<string, string[]> = {
  code: ['code', 'hsn', 'hsncode', 'hsnsac', 'sac'],
  description: ['description', 'desc', 'goodsservices', 'particulars'],
  rateBp: ['rate', 'ratebp', 'gstrate', 'ratepercent', 'gst'],
  cessBp: ['cess', 'cessbp', 'cessrate'],
  isService: ['isservice', 'sac', 'servicetype'],
};

const TDS_TCS_HEADERS: Record<string, string[]> = {
  key: ['section', 'sectioncode', 'code'],
  description: ['nature', 'natureofpayment', 'description', 'desc'],
  rateBp: ['rate', 'ratebp', 'ratepercent', 'companyrate'],
  rateBpIndividual: ['individualrate', 'rateindividual', 'individual'],
  rateBpNoPan: ['nopanrate', 'ratenopan', 'nopan'],
  thresholdSinglePaise: ['thresholdsingle', 'threshold', 'singlethreshold'],
  thresholdAnnualPaise: ['thresholdannual', 'annualthreshold'],
};

function mapHeaders(headers: string[], source: StatutoryPackKind): Record<string, number> {
  const map = source === 'HSN' || source === 'GST_RATE' ? HSN_HEADERS : TDS_TCS_HEADERS;
  const norm = headers.map(normHeader);
  const out: Record<string, number> = {};
  for (const [logical, acceptables] of Object.entries(map)) {
    const idx = norm.findIndex((h) => acceptables.includes(h));
    if (idx !== -1) out[logical] = idx;
  }
  return out;
}

export interface ParseResult {
  rows: StatutoryPackRow[];
  warnings: StatutoryPackWarning[];
  sourceHash: string;
  sourceName: string;
}

function hashPayload(payload: string): string {
  return createHash('sha256').update(payload).digest('hex');
}

function rowFromObject(
  r: Record<string, unknown>,
  packKind: StatutoryPackKind,
  warnings: StatutoryPackWarning[],
  idx: number,
): StatutoryPackRow | null {
  if (packKind === 'HSN' || packKind === 'GST_RATE') {
    const key = String(r.code ?? r.hsn ?? r.hsnCode ?? '').trim();
    if (!key) {
      warnings.push({ code: 'ROW_MISSING_KEY', severity: 'warning', title: `Row ${idx + 1} missing HSN/SAC code`, message: 'Skipped.', rowKey: `row_${idx + 1}` });
      return null;
    }
    return {
      key,
      description: String(r.description ?? r.desc ?? ''),
      rateBp: Math.max(0, Math.trunc(Number(r.rateBp ?? r.rate ?? 0))),
      cessBp: Math.max(0, Math.trunc(Number(r.cessBp ?? r.cess ?? 0))),
      chapter: r.chapter !== undefined ? Math.trunc(Number(r.chapter)) : undefined,
      isService: r.isService === true || String(r.isService) === 'true',
      sourceNote: typeof r.sourceNote === 'string' ? r.sourceNote : undefined,
      effectiveFrom: typeof r.effectiveFrom === 'string' ? r.effectiveFrom : undefined,
      effectiveTo: typeof r.effectiveTo === 'string' ? r.effectiveTo : undefined,
    };
  }
  const key = String(r.section ?? r.sectionCode ?? r.code ?? '').trim();
  if (!key) {
    warnings.push({ code: 'ROW_MISSING_KEY', severity: 'warning', title: `Row ${idx + 1} missing section code`, message: 'Skipped.' });
    return null;
  }
  return {
    key,
    description: String(r.description ?? r.nature ?? ''),
    rateBp: Math.max(0, Math.trunc(Number(r.rateBp ?? r.rate ?? 0))),
    rateBpNoPan: r.rateBpNoPan !== undefined ? Math.trunc(Number(r.rateBpNoPan)) : undefined,
    thresholdSinglePaise: r.thresholdSinglePaise !== undefined ? Math.trunc(Number(r.thresholdSinglePaise)) : undefined,
    thresholdAnnualPaise: r.thresholdAnnualPaise !== undefined ? Math.trunc(Number(r.thresholdAnnualPaise)) : undefined,
    sourceNote: typeof r.sourceNote === 'string' ? r.sourceNote : undefined,
  };
}

function parseTabular(
  headers: string[],
  dataRows: string[][],
  source: StatutoryPackSource,
  packKind: StatutoryPackKind,
): ParseResult {
  const warnings: StatutoryPackWarning[] = [];
  const idx = mapHeaders(headers, packKind);
  const isTdsTcs = packKind === 'TDS' || packKind === 'TCS';
  const keyCol = isTdsTcs ? idx.key : idx.code;
  if (keyCol === undefined || idx.description === undefined) {
    return {
      rows: [],
      warnings: [{ code: 'MISSING_COLUMNS', severity: 'danger', title: 'Required columns missing', message: 'Pack must contain key/code and description columns.' }],
      sourceHash: hashPayload((source.rawText ?? '') + dataRows.length),
      sourceName: source.sourceName,
    };
  }
  const rows: StatutoryPackRow[] = [];
  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const key = (r[keyCol] ?? '').trim();
    if (!key) {
      warnings.push({ code: 'ROW_MISSING_KEY', severity: 'warning', title: `Row ${i + 2} missing key`, message: 'Skipped.' });
      continue;
    }
    const description = (r[idx.description] ?? '').trim();
    const rateBp = parseRateBp(r[idx.rateBp] ?? '');
    if (isTdsTcs) {
      rows.push({
        key, description, rateBp,
        rateBpNoPan: idx.rateBpNoPan !== undefined ? parseRateBp(r[idx.rateBpNoPan] ?? '') : undefined,
        thresholdSinglePaise: idx.thresholdSinglePaise !== undefined ? Math.round(Number(r[idx.thresholdSinglePaise] ?? 0) * 100) : undefined,
        thresholdAnnualPaise: idx.thresholdAnnualPaise !== undefined ? Math.round(Number(r[idx.thresholdAnnualPaise] ?? 0) * 100) : undefined,
      });
    } else {
      rows.push({
        key, description, rateBp,
        cessBp: idx.cessBp !== undefined ? parseRateBp(r[idx.cessBp] ?? '') : 0,
        isService: idx.isService !== undefined ? /yes|true|1|sac/i.test(r[idx.isService] ?? '') : /^99/.test(key),
      });
    }
  }
  return { rows, warnings, sourceHash: hashPayload(JSON.stringify({ sourceName: source.sourceName, headers, dataRows })), sourceName: source.sourceName };
}

function parseJson(source: StatutoryPackSource, packKind: StatutoryPackKind): ParseResult {
  const text = source.rawText ?? '';
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch {
    return { rows: [], warnings: [{ code: 'INVALID_JSON', severity: 'danger', title: 'Invalid JSON', message: 'Payload could not be parsed as JSON.' }], sourceHash: hashPayload(text), sourceName: source.sourceName };
  }
  const arr = Array.isArray(parsed) ? parsed : Array.isArray((parsed as { rows?: unknown }).rows) ? ((parsed as { rows: unknown[] }).rows) : null;
  if (!arr) {
    return { rows: [], warnings: [{ code: 'JSON_NO_ROWS', severity: 'danger', title: 'JSON has no rows', message: 'Expected a top-level array or { rows: [...] }.' }], sourceHash: hashPayload(text), sourceName: source.sourceName };
  }
  const warnings: StatutoryPackWarning[] = [];
  const rows: StatutoryPackRow[] = [];
  for (let i = 0; i < arr.length; i++) {
    const r = arr[i] as Record<string, unknown>;
    const row = rowFromObject(r, packKind, warnings, i);
    if (row) rows.push(row);
  }
  return { rows, warnings, sourceHash: hashPayload(text), sourceName: source.sourceName };
}

export function parseStatutoryPack(source: StatutoryPackSource, packKind: StatutoryPackKind): ParseResult {
  if (source.kind === 'json') return parseJson(source, packKind);
  if (source.kind === 'xlsx') {
    if (!source.sheetHeaders || !source.sheetRows) {
      return { rows: [], warnings: [{ code: 'XLSX_MISSING_SHEET', severity: 'danger', title: 'XLSX sheet not supplied', message: 'XLSX source requires pre-parsed sheetHeaders + sheetRows.' }], sourceHash: '', sourceName: source.sourceName };
    }
    return parseTabular(source.sheetHeaders, source.sheetRows, source, packKind);
  }
  if (source.kind === 'csv' || source.kind === 'pasted_text') {
    const text = source.rawText ?? '';
    const table = splitPackCsv(text);
    if (table.length < 2) {
      return { rows: [], warnings: [{ code: 'NO_DATA_ROWS', severity: 'danger', title: 'No data rows', message: 'Input has no header + data rows.' }], sourceHash: hashPayload(text), sourceName: source.sourceName };
    }
    return parseTabular(table[0], table.slice(1), source, packKind);
  }
  return { rows: [], warnings: [{ code: 'UNSUPPORTED_SOURCE', severity: 'danger', title: 'Unsupported source', message: `Source kind ${source.kind} is not supported.` }], sourceHash: '', sourceName: source.sourceName };
}