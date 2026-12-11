-- Phase P8: Proposed Entries Inbox & Fixed Asset Depreciable Flag
-- All draft proposals from plugins, Reconciliation Workbench, and Depreciation live here
-- until a human explicitly reviews and confirms posting.

CREATE TABLE IF NOT EXISTS proposed_entries (
  id TEXT PRIMARY KEY,
  source_type TEXT NOT NULL CHECK (source_type IN ('plugin', 'workbench', 'depreciation')),
  source_id TEXT NOT NULL,
  row_key TEXT NOT NULL,
  period TEXT NOT NULL DEFAULT '',
  proposal_type TEXT NOT NULL CHECK (proposal_type IN ('voucherDraft', 'stockOpeningSet')),
  reason TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'posted', 'rejected', 'failed', 'undone')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  decided_by TEXT,
  decided_at TEXT,
  posted_voucher_id TEXT,
  undo_snapshot_json TEXT,
  error_text TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_proposed_entries_unique_source
  ON proposed_entries (source_type, source_id, row_key, period);

CREATE INDEX IF NOT EXISTS idx_proposed_entries_status
  ON proposed_entries (status, created_at DESC);

ALTER TABLE ledgers ADD COLUMN is_depreciable INTEGER NOT NULL DEFAULT 1;
