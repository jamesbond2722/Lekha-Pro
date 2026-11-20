-- Migration 007: Period Lock Dates and Voucher Type Locks
-- Implements books_locked_till, per-voucher-type locks, password override, and override auditing

CREATE TABLE IF NOT EXISTS lock_dates (
  id TEXT PRIMARY KEY DEFAULT 'current',
  books_locked_till TEXT,
  override_password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS voucher_type_locks (
  voucher_type_id TEXT PRIMARY KEY REFERENCES voucher_types(id),
  locked_till TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lock_override_logs (
  id TEXT PRIMARY KEY,
  voucher_id TEXT,
  voucher_date TEXT NOT NULL,
  locked_till TEXT NOT NULL,
  reason TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial default lock settings
INSERT OR IGNORE INTO lock_dates (id, books_locked_till, override_password_hash, created_at, updated_at)
VALUES ('current', NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
