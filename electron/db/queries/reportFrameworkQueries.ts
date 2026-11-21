import type { SqliteDatabase } from '../types';

export interface SavedReportView {
  id: string;
  report_id: string;
  name: string;
  filters_json?: string | null;
  columns_json?: string | null;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface PrintTemplateRecord {
  id: string;
  doc_type: string;
  name: string;
  json_layout: string;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface ReportScheduleRecord {
  id: string;
  report_id: string;
  params_json?: string | null;
  format: 'pdf' | 'xlsx' | 'csv' | 'json' | 'xml';
  folder: string;
  cron_rule?: string | null;
  is_active: number;
  last_run_at?: string | null;
  created_at: string;
  updated_at: string;
}

// 1. Saved Views
export function saveReportViewQuery(
  db: SqliteDatabase,
  view: { id?: string; reportId: string; name: string; filtersJson?: string; columnsJson?: string; isDefault?: boolean }
): SavedReportView {
  const id = view.id || `view_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const isDef = view.isDefault ? 1 : 0;

  if (isDef) {
    db.prepare(`UPDATE report_views SET is_default = 0 WHERE report_id = ?`).run(view.reportId);
  }

  db.prepare(`
    INSERT INTO report_views (id, report_id, name, filters_json, columns_json, is_default, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      filters_json = excluded.filters_json,
      columns_json = excluded.columns_json,
      is_default = excluded.is_default,
      updated_at = excluded.updated_at
  `).run(
    id,
    view.reportId,
    view.name,
    view.filtersJson ?? null,
    view.columnsJson ?? null,
    isDef,
    now,
    now
  );

  return db.prepare(`SELECT * FROM report_views WHERE id = ?`).get(id) as SavedReportView;
}

export function getReportViewsQuery(db: SqliteDatabase, reportId: string): SavedReportView[] {
  return db.prepare(`
    SELECT * FROM report_views WHERE report_id = ? ORDER BY is_default DESC, name ASC
  `).all(reportId) as SavedReportView[];
}

export function deleteReportViewQuery(db: SqliteDatabase, viewId: string): boolean {
  const res = db.prepare(`DELETE FROM report_views WHERE id = ?`).run(viewId);
  return res.changes > 0;
}

// 2. Print Templates
export function savePrintTemplateQuery(
  db: SqliteDatabase,
  tpl: { id?: string; docType: string; name: string; jsonLayout: string; isDefault?: boolean }
): PrintTemplateRecord {
  const id = tpl.id || `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const isDef = tpl.isDefault ? 1 : 0;

  if (isDef) {
    db.prepare(`UPDATE print_templates SET is_default = 0 WHERE doc_type = ?`).run(tpl.docType);
  }

  db.prepare(`
    INSERT INTO print_templates (id, doc_type, name, json_layout, is_default, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      json_layout = excluded.json_layout,
      is_default = excluded.is_default,
      updated_at = excluded.updated_at
  `).run(
    id,
    tpl.docType,
    tpl.name,
    tpl.jsonLayout,
    isDef,
    now,
    now
  );

  return db.prepare(`SELECT * FROM print_templates WHERE id = ?`).get(id) as PrintTemplateRecord;
}

export function getPrintTemplatesQuery(db: SqliteDatabase, docType: string): PrintTemplateRecord[] {
  return db.prepare(`
    SELECT * FROM print_templates WHERE doc_type = ? ORDER BY is_default DESC, name ASC
  `).all(docType) as PrintTemplateRecord[];
}

export function getPrintTemplateByIdQuery(db: SqliteDatabase, id: string): PrintTemplateRecord | null {
  return (db.prepare(`SELECT * FROM print_templates WHERE id = ?`).get(id) as PrintTemplateRecord) || null;
}

export function deletePrintTemplateQuery(db: SqliteDatabase, id: string): boolean {
  const res = db.prepare(`DELETE FROM print_templates WHERE id = ?`).run(id);
  return res.changes > 0;
}

// 3. Report Schedules
export function saveReportScheduleQuery(
  db: SqliteDatabase,
  schedule: { id?: string; reportId: string; paramsJson?: string; format: string; folder: string; cronRule?: string; isActive?: boolean }
): ReportScheduleRecord {
  const id = schedule.id || `sch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const active = schedule.isActive === false ? 0 : 1;

  db.prepare(`
    INSERT INTO report_schedules (id, report_id, params_json, format, folder, cron_rule, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      params_json = excluded.params_json,
      format = excluded.format,
      folder = excluded.folder,
      cron_rule = excluded.cron_rule,
      is_active = excluded.is_active,
      updated_at = excluded.updated_at
  `).run(
    id,
    schedule.reportId,
    schedule.paramsJson ?? null,
    schedule.format,
    schedule.folder,
    schedule.cronRule ?? null,
    active,
    now,
    now
  );

  return db.prepare(`SELECT * FROM report_schedules WHERE id = ?`).get(id) as ReportScheduleRecord;
}

export function getReportSchedulesQuery(db: SqliteDatabase): ReportScheduleRecord[] {
  return db.prepare(`SELECT * FROM report_schedules ORDER BY created_at DESC`).all() as ReportScheduleRecord[];
}

export function deleteReportScheduleQuery(db: SqliteDatabase, id: string): boolean {
  const res = db.prepare(`DELETE FROM report_schedules WHERE id = ?`).run(id);
  return res.changes > 0;
}

export function updateScheduleLastRunQuery(db: SqliteDatabase, id: string, lastRunAt?: string): boolean {
  const runTime = lastRunAt || new Date().toISOString();
  const res = db.prepare(`UPDATE report_schedules SET last_run_at = ?, updated_at = ? WHERE id = ?`).run(runTime, runTime, id);
  return res.changes > 0;
}
