-- Migration 026: Per-company password lock stored inside each .lekha file.
-- Ensures every locked company requires its own password on open and switch.

CREATE TABLE IF NOT EXISTS company_security (
  id TEXT PRIMARY KEY CHECK (id = 'current'),
  password_hash TEXT,
  password_hint TEXT,
  require_on_switch INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

PRAGMA user_version = 26;
