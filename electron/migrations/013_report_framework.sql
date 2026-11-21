-- Migration 013: Report Framework, Saved Views, Print Templates & Schedules
-- Phase 8.1 - 8.8

CREATE TABLE IF NOT EXISTS report_views (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL,
  name TEXT NOT NULL,
  filters_json TEXT,
  columns_json TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_report_views_report ON report_views(report_id);
CREATE INDEX IF NOT EXISTS idx_report_views_default ON report_views(report_id, is_default);

CREATE TABLE IF NOT EXISTS print_templates (
  id TEXT PRIMARY KEY,
  doc_type TEXT NOT NULL,
  name TEXT NOT NULL,
  json_layout TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_print_templates_doctype ON print_templates(doc_type);

CREATE TABLE IF NOT EXISTS report_schedules (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL,
  params_json TEXT,
  format TEXT NOT NULL CHECK(format IN ('pdf', 'xlsx', 'csv', 'json', 'xml')),
  folder TEXT NOT NULL,
  cron_rule TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_report_schedules_active ON report_schedules(is_active);
