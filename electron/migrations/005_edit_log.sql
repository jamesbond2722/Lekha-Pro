-- Migration 005: Audit Edit Log Table (Companies Act / Tally Spec Compliant)
-- Implements immutable versioned audit log with cryptographic hash chain and trigger guards

CREATE TABLE IF NOT EXISTS audit_edit_log (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('CREATE','ALTER','CANCEL','DELETE','RESTORE','LOCK','UNLOCK','LOGIN','PRINT','EXPORT','SETTING')),
  prev_snapshot_json TEXT,
  curr_snapshot_json TEXT,
  changed_fields_json TEXT,
  reason TEXT,
  user_id TEXT NOT NULL,
  machine_name TEXT,
  app_version TEXT,
  prev_hash TEXT,
  row_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(entity_type, entity_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_ael_entity ON audit_edit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_ael_time ON audit_edit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_ael_user ON audit_edit_log(user_id, created_at);

-- Immutability triggers: prevent any manual or automated tampering
CREATE TRIGGER IF NOT EXISTS ael_no_update BEFORE UPDATE ON audit_edit_log
BEGIN
  SELECT RAISE(ABORT, 'edit log is immutable');
END;

CREATE TRIGGER IF NOT EXISTS ael_no_delete BEFORE DELETE ON audit_edit_log
BEGIN
  SELECT RAISE(ABORT, 'edit log is immutable');
END;

-- One-time migration of historical audit_log rows into audit_edit_log (if audit_log exists)
INSERT OR IGNORE INTO audit_edit_log (
  id,
  entity_type,
  entity_id,
  version_number,
  action,
  prev_snapshot_json,
  curr_snapshot_json,
  changed_fields_json,
  reason,
  user_id,
  machine_name,
  app_version,
  prev_hash,
  row_hash,
  created_at
)
SELECT
  'ael_' || al.id,
  al.entity_type,
  al.entity_id,
  1 AS version_number,
  CASE
    WHEN LOWER(al.action) = 'create' THEN 'CREATE'
    WHEN LOWER(al.action) = 'update' THEN 'ALTER'
    WHEN LOWER(al.action) IN ('cancel', 'void') THEN 'CANCEL'
    ELSE 'ALTER'
  END AS action,
  NULL AS prev_snapshot_json,
  al.details_json AS curr_snapshot_json,
  al.details_json AS changed_fields_json,
  'Migrated from legacy audit log' AS reason,
  COALESCE(al.performed_by, 'admin') AS user_id,
  'localhost' AS machine_name,
  '1.0.0' AS app_version,
  NULL AS prev_hash,
  'legacy_' || al.id AS row_hash,
  al.created_at
FROM audit_log al;
