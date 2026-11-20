-- Phase 7.3: Feature Registry and Company Profile

CREATE TABLE IF NOT EXISTS feature_flags (
  key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK(source IN ('industry','user','dependency')),
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feature_flags_enabled ON feature_flags(enabled);

CREATE TABLE IF NOT EXISTS company_profile (
  id INTEGER PRIMARY KEY CHECK(id=1),
  entity_type TEXT NOT NULL,
  industry_key TEXT NOT NULL,
  accounting_basis TEXT NOT NULL DEFAULT 'accrual' CHECK(accounting_basis IN ('accrual','cash','mixed')),
  fy_start_month INTEGER NOT NULL DEFAULT 4,
  gst_registered INTEGER DEFAULT 0,
  gst_scheme TEXT,
  tds_applicable INTEGER DEFAULT 0,
  audit_applicable INTEGER DEFAULT 0,
  state_code TEXT,
  pan TEXT,
  tan TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
