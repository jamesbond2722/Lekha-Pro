-- Migration app_002: real logins, per-company access and a log of failed attempts.
-- Runs on the app-level database (app.db), not on a company file.

ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN recovery_hash TEXT;
ALTER TABLE users ADD COLUMN last_login_at TEXT;

-- Which company files a user may open, and with which role. A user with no
-- rows here may open every company with their normal role.
CREATE TABLE IF NOT EXISTS company_access (
  user_id TEXT NOT NULL,
  company_file TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('Owner', 'Accountant', 'Auditor', 'DataEntry')),
  PRIMARY KEY (user_id, company_file)
);

-- Every wrong password is kept so the Owner can see what happened.
CREATE TABLE IF NOT EXISTS login_failures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  attempted_at TEXT NOT NULL,
  reason TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_login_failures_username ON login_failures(username, attempted_at);

PRAGMA user_version = 2;
