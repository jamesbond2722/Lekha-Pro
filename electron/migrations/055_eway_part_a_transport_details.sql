-- Migration 055: Phase 7A-2 — E-Way Bill Part-A & Part-B Transport Details on Vouchers
-- Adds transporter name, transport mode, vehicle type, transport doc no/date,
-- sub-supply type, and transaction type to vouchers without breaking existing data.

ALTER TABLE vouchers ADD COLUMN transporter_name TEXT;
ALTER TABLE vouchers ADD COLUMN transport_mode TEXT;
ALTER TABLE vouchers ADD COLUMN vehicle_type TEXT;
ALTER TABLE vouchers ADD COLUMN transport_doc_no TEXT;
ALTER TABLE vouchers ADD COLUMN transport_doc_date TEXT;
ALTER TABLE vouchers ADD COLUMN eway_sub_supply_type TEXT;
ALTER TABLE vouchers ADD COLUMN eway_transaction_type INTEGER;

PRAGMA user_version = 55;
