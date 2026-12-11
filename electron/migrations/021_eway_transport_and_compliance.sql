-- Migration 021: E-Way Transport Fields on Vouchers & Statutory Compliance Filings

ALTER TABLE vouchers ADD COLUMN transporter_id TEXT;
ALTER TABLE vouchers ADD COLUMN vehicle_number TEXT;
ALTER TABLE vouchers ADD COLUMN distance_km INTEGER;

CREATE TABLE IF NOT EXISTS compliance_filings (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK(category IN ('GST', 'TDS', 'INCOME_TAX', 'TRUST', 'ROC')),
  title TEXT NOT NULL,
  period TEXT NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'FILED')),
  filed_on TEXT,
  ack_number TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_compliance_due ON compliance_filings(due_date);
