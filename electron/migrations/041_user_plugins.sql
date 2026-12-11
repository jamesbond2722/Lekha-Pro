-- 040_user_plugins.sql
-- Batch 5: declarative user plugins. Additive only; no ALTER of legacy columns.
-- PRAGMA user_version set by migrationRunner (40).

-- Installed plugins (declarative JSON payload, no executable code).
CREATE TABLE IF NOT EXISTS user_plugins (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  author TEXT,
  description TEXT,
  capability TEXT NOT NULL
    CHECK(capability IN ('custom_report', 'voucher_rule', 'dashboard_kpi', 'export_template')),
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

-- Run history (per execution).
CREATE TABLE IF NOT EXISTS plugin_runs (
  id TEXT PRIMARY KEY,
  plugin_id TEXT NOT NULL REFERENCES user_plugins(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  row_count INTEGER NOT NULL DEFAULT 0,
  truncated INTEGER NOT NULL DEFAULT 0,
  timed_out INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('ok', 'error', 'truncated', 'timed_out')),
  error_message TEXT,
  performed_by TEXT
);

-- Copy-to-AI prompt history (deterministic prompt strings).
CREATE TABLE IF NOT EXISTS plugin_prompts_history (
  id TEXT PRIMARY KEY,
  plugin_id TEXT REFERENCES user_plugins(id) ON DELETE SET NULL,
  prompt_text TEXT NOT NULL,
  prompt_hash TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  generated_by TEXT,
  kind TEXT NOT NULL CHECK(kind IN ('scaffold', 'fix_error', 'extend'))
);

CREATE INDEX IF NOT EXISTS idx_plugins_capability
  ON user_plugins(capability);
CREATE INDEX IF NOT EXISTS idx_plugin_runs_plugin
  ON plugin_runs(plugin_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_plugin_prompts_plugin
  ON plugin_prompts_history(plugin_id, generated_at DESC);
