/**
 * statutoryPackImporter.ts
 * ---------------------------------------------------------------------------
 * Parse a statutory pack (.csv / .xlsx pre-parsed / .json / pasted CBIC
 * notification text), produce a preview diff (added / updated / skipped
 * override / unchanged), then commit inside one SQLite transaction.
 *
 * Never imports `papaparse` / `xlsx` / `pdf-parse`. CSV split is hand-rolled.
 * XLSX handling receives pre-parsed `sheetHeaders` + `sheetRows` from the
 * caller (using `electron/engine/xlsxReader.ts`).
 *
 * Rows whose `is_user_override = 1` are NEVER overwritten unless
 * `options.force === true`.
 * ---------------------------------------------------------------------------
 */
import { createHash, randomUUID } from 'node:crypto';
import type { Database as SqliteDatabase } from 'better-sqlite3';
import type {
  StatutoryPackCommitResult,
  StatutoryPackDiffRow,
  StatutoryPackImportOptions,
  StatutoryPackKind,
  StatutoryPackPreview,
  StatutoryPackRow,
  StatutoryPackSource,
  StatutoryPackWarning,
} from '../../../src/shared/statutoryTypes';

// ---------------------------------------------------------------------------
// CSV / pasted-text tokenizer (RFC 4180-ish)
// ---------------------------------------------------------------------------
export function splitPackCsv(text: string): string[][] {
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

/** Convert "18" -> 1800, "18%" -> 1800, "0.25%" -> 25, "" -> 0. Integer bp. */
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

// ---------------------------------------------------------------------------
// Source -> rows
// ---------------------------------------------------------------------------
export interface ParseResult {
  rows: StatutoryPackRow[];
  warnings: StatutoryPackWarning[];
  sourceHash: string;
  sourceName: string;
}

function hashPayload(payload: string): string {
  return createHash('sha256').update(payload).digest('hex');
}

export function parseStatutoryPack(
  source: StatutoryPackSource,
  packKind: StatutoryPackKind,
): ParseResult {
  const warnings: StatutoryPackWarning[] = [];

  if (source.kind === 'json') {
    return parseJson(source, packKind);
  }
  if (source.kind === 'xlsx') {
    if (!source.sheetHeaders || !source.sheetRows) {
      return {
        rows: [], warnings: [{
          code: 'XLSX_MISSING_SHEET',
          severity: 'danger',
          title: 'XLSX sheet not supplied',
          message: 'XLSX source requires pre-parsed sheetHeaders + sheetRows.',
        }],
        sourceHash: '', sourceName: source.sourceName,
      };
    }
    return parseTabular(source.sheetHeaders, source.sheetRows, source, packKind);
  }
  if (source.kind === 'csv' || source.kind === 'pasted_text') {
    const text = source.rawText ?? '';
    const table = splitPackCsv(text);
    if (table.length < 2) {
      return {
        rows: [], warnings: [{
          code: 'NO_DATA_ROWS',
          severity: 'danger',
          title: 'No data rows',
          message: 'Input has no header + data rows.',
        }],
        sourceHash: hashPayload(text), sourceName: source.sourceName,
      };
    }
    return parseTabular(table[0], table.slice(1), source, packKind);
  }
  return {
    rows: [], warnings: [{
      code: 'UNSUPPORTED_SOURCE',
      severity: 'danger',
      title: 'Unsupported source',
      message: `Source kind ${source.kind} is not supported.`,
    }],
    sourceHash: '', sourceName: source.sourceName,
  };
}

function parseJson(source: StatutoryPackSource, packKind: StatutoryPackKind): ParseResult {
  const text = source.rawText ?? '';
  const warnings: StatutoryPackWarning[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      rows: [], warnings: [{
        code: 'INVALID_JSON',
        severity: 'danger',
        title: 'Invalid JSON',
        message: 'Payload could not be parsed as JSON.',
      }],
      sourceHash: hashPayload(text), sourceName: source.sourceName,
    };
  }
  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { rows?: unknown }).rows)
    ? ((parsed as { rows: unknown[] }).rows)
    : null;
  if (!arr) {
    return {
      rows: [], warnings: [{
        code: 'JSON_NO_ROWS',
        severity: 'danger',
        title: 'JSON has no rows',
        message: 'Expected a top-level array or { rows: [...] }.',
      }],
      sourceHash: hashPayload(text), sourceName: source.sourceName,
    };
  }
  const rows: StatutoryPackRow[] = [];
  for (let i = 0; i < arr.length; i++) {
    const r = arr[i] as Record<string, unknown>;
    const row = rowFromObject(r, packKind, warnings, i);
    if (row) rows.push(row);
  }
  return { rows, warnings, sourceHash: hashPayload(text), sourceName: source.sourceName };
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
      warnings.push({
        code: 'ROW_MISSING_KEY',
        severity: 'warning',
        title: `Row ${idx + 1} missing HSN/SAC code`,
        message: 'Skipped.',
        rowKey: `row_${idx + 1}`,
      });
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
    warnings.push({
      code: 'ROW_MISSING_KEY',
      severity: 'warning',
      title: `Row ${idx + 1} missing section code`,
      message: 'Skipped.',
    });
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
      rows: [], warnings: [{
        code: 'MISSING_COLUMNS',
        severity: 'danger',
        title: 'Required columns missing',
        message: 'Pack must contain key/code and description columns.',
      }],
      sourceHash: hashPayload((source.rawText ?? '') + dataRows.length), sourceName: source.sourceName,
    };
  }
  const rows: StatutoryPackRow[] = [];
  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const key = (r[keyCol] ?? '').trim();
    if (!key) {
      warnings.push({
        code: 'ROW_MISSING_KEY',
        severity: 'warning',
        title: `Row ${i + 2} missing key`,
        message: 'Skipped.',
      });
      continue;
    }
    const description = (r[idx.description] ?? '').trim();
    const rateBp = parseRateBp(r[idx.rateBp] ?? '');
    if (isTdsTcs) {
      rows.push({
        key,
        description,
        rateBp,
        rateBpNoPan: idx.rateBpNoPan !== undefined ? parseRateBp(r[idx.rateBpNoPan] ?? '') : undefined,
        thresholdSinglePaise: idx.thresholdSinglePaise !== undefined
          ? Math.round(Number(r[idx.thresholdSinglePaise] ?? 0) * 100) : undefined,
        thresholdAnnualPaise: idx.thresholdAnnualPaise !== undefined
          ? Math.round(Number(r[idx.thresholdAnnualPaise] ?? 0) * 100) : undefined,
      });
    } else {
      rows.push({
        key,
        description,
        rateBp,
        cessBp: idx.cessBp !== undefined ? parseRateBp(r[idx.cessBp] ?? '') : 0,
        isService: idx.isService !== undefined
          ? /yes|true|1|sac/i.test(r[idx.isService] ?? '')
          : /^99/.test(key),
      });
    }
  }
  const payload = JSON.stringify({ sourceName: source.sourceName, headers, dataRows });
  return { rows, warnings, sourceHash: hashPayload(payload), sourceName: source.sourceName };
}

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------
export function previewImport(
  db: SqliteDatabase,
  source: StatutoryPackSource,
  options: StatutoryPackImportOptions,
): StatutoryPackPreview {
  const parsed = parseStatutoryPack(source, options.packKind);
  const warnings = [...parsed.warnings];

  const selectExisting = db.prepare(
    `SELECT rate_bp, cess_bp, is_user_override, description FROM hsn_sac_master WHERE code = ?`,
  );
  const selectTds = db.prepare(
    `SELECT rate_bp_company AS rate_bp, 0 AS cess_bp, is_user_override, section_code AS description
     FROM tds_tcs_user_overrides WHERE section_code = ? AND kind = ?`,
  );

  const isTdsTcs = options.packKind === 'TDS' || options.packKind === 'TCS';
  const diffRows: StatutoryPackDiffRow[] = [];
  let added = 0, updated = 0, skipped = 0, unchanged = 0;

  for (const row of parsed.rows) {
    const existing = isTdsTcs
      ? (selectTds.get(row.key, options.packKind) as Record<string, unknown> | undefined)
      : (selectExisting.get(row.key) as Record<string, unknown> | undefined);

    if (!existing) {
      added++;
      diffRows.push({
        key: row.key,
        description: row.description,
        rateBp: row.rateBp,
        status: 'added',
        previousRateBp: null,
        isUserOverride: false,
      });
      continue;
    }

    const prevRate = Number(existing.rate_bp ?? 0);
    const isOverride = Number(existing.is_user_override ?? 0) === 1;
    if (isOverride && !options.force) {
      skipped++;
      diffRows.push({
        key: row.key,
        description: row.description,
        rateBp: row.rateBp,
        status: 'skippedDueToUserOverride',
        previousRateBp: prevRate,
        isUserOverride: true,
      });
      continue;
    }
    if (prevRate === row.rateBp) {
      unchanged++;
      diffRows.push({
        key: row.key,
        description: row.description,
        rateBp: row.rateBp,
        status: 'unchanged',
        previousRateBp: prevRate,
        isUserOverride: isOverride,
      });
      continue;
    }
    updated++;
    diffRows.push({
      key: row.key,
      description: row.description,
      rateBp: row.rateBp,
      status: 'updated',
      previousRateBp: prevRate,
      isUserOverride: isOverride,
    });
  }

  return {
    packKind: options.packKind,
    sourceName: parsed.sourceName,
    sourceHash: parsed.sourceHash,
    added, updated, skippedDueToUserOverride: skipped, unchanged,
    rows: diffRows,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Commit (atomic)
// ---------------------------------------------------------------------------
export function commitImport(
  db: SqliteDatabase,
  source: StatutoryPackSource,
  options: StatutoryPackImportOptions,
): StatutoryPackCommitResult {
  const preview = previewImport(db, source, options);
  const historyId = randomUUID();
  const now = new Date().toISOString();
  const isTdsTcs = options.packKind === 'TDS' || options.packKind === 'TCS';

  const tx = db.transaction(() => {
    if (!isTdsTcs) {
      // HSN / GST_RATE path
      const parsed = parseStatutoryPack(source, options.packKind);
      const insertNew = db.prepare(
        `INSERT INTO hsn_sac_master
          (code, description, chapter, is_service, rate_bp, cess_bp,
           is_user_override, effective_from, effective_to, source_note,
           updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
      );
      const updateRow = db.prepare(
        `UPDATE hsn_sac_master SET
           description = ?, rate_bp = ?, cess_bp = ?, source_note = ?, updated_at = ?
         WHERE code = ? AND (is_user_override = 0 OR ? = 1)`,
      );
      const exists = db.prepare(`SELECT is_user_override FROM hsn_sac_master WHERE code = ?`);
      for (const row of parsed.rows) {
        const chapter = row.chapter ?? (/^99/.test(row.key) ? 99 : parseInt(row.key.slice(0, 2), 10) || 0);
        const prev = exists.get(row.key) as { is_user_override: number } | undefined;
        if (!prev) {
          insertNew.run(
            row.key, row.description, chapter, row.isService ? 1 : 0,
            row.rateBp, row.cessBp ?? 0,
            row.effectiveFrom ?? null, row.effectiveTo ?? null,
            row.sourceNote ?? null, now,
          );
        } else if (prev.is_user_override === 0 || options.force) {
          updateRow.run(
            row.description, row.rateBp, row.cessBp ?? 0,
            row.sourceNote ?? null, now, row.key, options.force ? 1 : 0,
          );
        }
      }
    } else {
      // TDS / TCS path â€” UPSERT into tds_tcs_user_overrides
      const parsed = parseStatutoryPack(source, options.packKind);
      const upsert = db.prepare(
        `INSERT INTO tds_tcs_user_overrides
          (id, section_code, kind, rate_bp_company, rate_bp_individual,
           rate_bp_no_pan, threshold_single_paise, threshold_annual_paise,
           notes, is_user_override, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT(section_code, kind) DO UPDATE SET
           rate_bp_company = excluded.rate_bp_company,
           rate_bp_no_pan = excluded.rate_bp_no_pan,
           threshold_single_paise = excluded.threshold_single_paise,
           threshold_annual_paise = excluded.threshold_annual_paise,
           notes = excluded.notes,
           updated_at = excluded.updated_at`,
      );
      for (const row of parsed.rows) {
        upsert.run(
          `${options.packKind}_${row.key}`, row.key, options.packKind,
          row.rateBp, row.rateBp ?? null, row.rateBpNoPan ?? null,
          row.thresholdSinglePaise ?? null, row.thresholdAnnualPaise ?? null,
          row.sourceNote ?? null, now,
        );
      }
    }

    db.prepare(
      `INSERT INTO statutory_pack_history
        (id, pack_kind, source_name, source_hash, added_count, updated_count,
         skipped_override_count, imported_at, imported_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      historyId, options.packKind, preview.sourceName, preview.sourceHash,
      preview.added, preview.updated, preview.skippedDueToUserOverride,
      now, options.performedBy, null,
    );
  });

  try {
    tx();
    return {
      ok: true,
      packKind: options.packKind,
      added: preview.added,
      updated: preview.updated,
      skippedDueToUserOverride: preview.skippedDueToUserOverride,
      historyId,
    };
  } catch (e) {
    return {
      ok: false,
      packKind: options.packKind,
      added: 0, updated: 0, skippedDueToUserOverride: 0,
      historyId, error: (e as Error).message,
    };
  }
}
