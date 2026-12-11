-- 047_plugin_capabilities_and_scan_aliases.sql
-- Migration 047: Expand user_plugins capability CHECK constraint to all 7 capabilities
-- and add scan_item_aliases for learned OCR-to-stock-item mappings.

CREATE TABLE IF NOT EXISTS user_plugins_v2 (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  author TEXT,
  description TEXT,
  capability TEXT NOT NULL
    CHECK(capability IN ('custom_report', 'voucher_rule', 'dashboard_kpi', 'export_template', 'reminder_rule', 'import_mapper', 'gst_check')),
  payload_json TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  installed_at TEXT NOT NULL,
  installed_by TEXT,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  last_run_status TEXT
    CHECK(last_run_status IN ('ok', 'error', 'truncated', 'timed_out', 'never') OR last_run_status IS NULL),
  UNIQUE(name, version)
);

INSERT OR IGNORE INTO user_plugins_v2 (id, name, version, author, description, capability, payload_json, payload_hash, installed_at, installed_by, is_enabled, last_run_at, last_run_status)
SELECT id, name, version, author, description, capability, payload_json, payload_hash, installed_at, installed_by, is_enabled, last_run_at, last_run_status
FROM user_plugins;

DROP TABLE IF EXISTS user_plugins;
ALTER TABLE user_plugins_v2 RENAME TO user_plugins;

CREATE TABLE IF NOT EXISTS scan_item_aliases (
  id TEXT PRIMARY KEY,
  raw_name TEXT NOT NULL,
  normalized_raw TEXT NOT NULL,
  stock_item_id TEXT NOT NULL,
  supplier_key TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(normalized_raw, supplier_key)
);

CREATE INDEX IF NOT EXISTS idx_scan_item_aliases_norm ON scan_item_aliases(normalized_raw);
