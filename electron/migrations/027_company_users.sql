-- Migration 027: Separate per-company login credentials stored strictly inside each .lekha file.
-- Every company maintains its own Owner/staff users and passwords, completely isolated from other companies.

CREATE TABLE IF NOT EXISTS company_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('Owner', 'Accountant', 'Auditor', 'DataEntry')),
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS company_login_failures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  attempted_at TEXT NOT NULL,
  reason TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_company_login_failures ON company_login_failures(username, attempted_at);

PRAGMA user_version = 27;
