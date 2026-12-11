-- LekhaPro: Scan Bill & Supplier Template Persistence (A3)
CREATE TABLE IF NOT EXISTS scan_documents (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'needs_attention',
  result_json TEXT NOT NULL,
  voucher_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scan_documents_hash ON scan_documents(file_hash);
CREATE INDEX IF NOT EXISTS idx_scan_documents_status ON scan_documents(status);

CREATE TABLE IF NOT EXISTS supplier_templates (
  supplier_key TEXT PRIMARY KEY,
  template_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

PRAGMA user_version = 37;
