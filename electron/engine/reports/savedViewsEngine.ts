/**
 * electron/engine/reports/savedViewsEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 3B Report Personalisation Engine (Section 3.6 & Section 5 Item 12):
 *   - Persists per-company, per-report Saved Views (filters, Basis of Values,
 *     Change View mode, visible columns, and custom formula columns) inside the
 *     existing SQLite `report_views` table (migration 013).
 *   - Strictly SQLite-persisted (AGENTS.md Rule 8).
 * ---------------------------------------------------------------------------
 */

import { randomUUID } from 'crypto';
import type { SqliteDatabase } from '../../db/types';

export interface CustomColumnSpec {
  id: string;
  header: string;
  formulaId: string;
  leftColumnKey: string;
  rightColumnKey?: string;
  outputType: 'money' | 'qty' | 'percent_bp';
}

export interface SavedReportViewConfig {
  basisOfValues?: 'actual' | 'net_of_tax' | 'including_optional';
  viewVariant?: string;
  filters?: Record<string, unknown>;
  visibleColumns?: string[];
  customColumns?: CustomColumnSpec[];
}

export interface SavedReportViewRecord {
  id: string;
  reportId: string;
  name: string;
  config: SavedReportViewConfig;
  isDefault: boolean;
  updatedAt: string;
}

export function listSavedReportViews(
  db: SqliteDatabase,
  reportId: string,
): SavedReportViewRecord[] {
  const rows = db
    .prepare(
      `SELECT id, report_id, name, filters_json, columns_json, is_default, updated_at
       FROM report_views
       WHERE report_id = ?
       ORDER BY is_default DESC, name ASC`,
    )
    .all(reportId) as Array<{
    id: string;
    report_id: string;
    name: string;
    filters_json: string | null;
    columns_json: string | null;
    is_default: number;
    updated_at: string;
  }>;

  return rows.map((r) => {
    let filtersParsed: Record<string, unknown> = {};
    let colsParsed: Record<string, unknown> = {};
    try {
      if (r.filters_json) filtersParsed = JSON.parse(r.filters_json);
    } catch { /* keep empty */ }
    try {
      if (r.columns_json) colsParsed = JSON.parse(r.columns_json);
    } catch { /* keep empty */ }

    return {
      id: r.id,
      reportId: r.report_id,
      name: r.name,
      config: {
        basisOfValues: (filtersParsed.basisOfValues as SavedReportViewConfig['basisOfValues']) || 'actual',
        viewVariant: filtersParsed.viewVariant ? String(filtersParsed.viewVariant) : undefined,
        filters: (filtersParsed.filters as Record<string, unknown>) || {},
        visibleColumns: Array.isArray(colsParsed.visibleColumns)
          ? (colsParsed.visibleColumns as string[])
          : undefined,
        customColumns: Array.isArray(colsParsed.customColumns)
          ? (colsParsed.customColumns as CustomColumnSpec[])
          : [],
      },
      isDefault: r.is_default === 1,
      updatedAt: r.updated_at,
    };
  });
}

export function saveReportView(
  db: SqliteDatabase,
  input: {
    id?: string;
    reportId: string;
    name: string;
    config: SavedReportViewConfig;
    isDefault?: boolean;
  },
): SavedReportViewRecord {
  const cleanName = String(input.name || '').trim();
  if (!cleanName) throw new Error('Saved view name is required.');
  const cleanReportId = String(input.reportId || '').trim();
  if (!cleanReportId) throw new Error('Report ID is required.');

  const id = input.id || `rv_${randomUUID()}`;
  const now = new Date().toISOString();
  const isDefault = input.isDefault ? 1 : 0;

  const filtersJson = JSON.stringify({
    basisOfValues: input.config.basisOfValues || 'actual',
    viewVariant: input.config.viewVariant || null,
    filters: input.config.filters || {},
  });
  const columnsJson = JSON.stringify({
    visibleColumns: input.config.visibleColumns || null,
    customColumns: input.config.customColumns || [],
  });

  const tx = db.transaction(() => {
    if (isDefault === 1) {
      db.prepare('UPDATE report_views SET is_default = 0 WHERE report_id = ?').run(cleanReportId);
    }
    db.prepare(
      `INSERT INTO report_views (id, report_id, name, filters_json, columns_json, is_default, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         filters_json = excluded.filters_json,
         columns_json = excluded.columns_json,
         is_default = excluded.is_default,
         updated_at = excluded.updated_at`,
    ).run(id, cleanReportId, cleanName, filtersJson, columnsJson, isDefault, now, now);
  });
  tx();

  return {
    id,
    reportId: cleanReportId,
    name: cleanName,
    config: input.config,
    isDefault: isDefault === 1,
    updatedAt: now,
  };
}

export function deleteSavedReportView(db: SqliteDatabase, id: string): void {
  db.prepare('DELETE FROM report_views WHERE id = ?').run(id);
}
