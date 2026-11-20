-- Migration 010: Database Performance Tuning & Composite Indexes
-- Denormalizes voucher_date to voucher_entries and stock_movements for lightning-fast queries at 50k+ vouchers

ALTER TABLE voucher_entries ADD COLUMN voucher_date TEXT;
UPDATE voucher_entries SET voucher_date = (SELECT date FROM vouchers WHERE vouchers.id = voucher_entries.voucher_id);

ALTER TABLE stock_movements ADD COLUMN voucher_date TEXT;
UPDATE stock_movements SET voucher_date = (SELECT date FROM vouchers WHERE vouchers.id = stock_movements.voucher_id);

ALTER TABLE bill_references ADD COLUMN status TEXT DEFAULT 'open';

-- High-speed composite indexes for large ledgers and inventory
CREATE INDEX IF NOT EXISTS idx_ve_ledger_vdate ON voucher_entries(ledger_id, voucher_date);
CREATE INDEX IF NOT EXISTS idx_ve_vdate ON voucher_entries(voucher_date);
CREATE INDEX IF NOT EXISTS idx_sm_item_vdate ON stock_movements(item_id, voucher_date);
CREATE INDEX IF NOT EXISTS idx_vouchers_type_date ON vouchers(voucher_type, date);
CREATE INDEX IF NOT EXISTS idx_vouchers_party_date ON vouchers(party_ledger_id, date);
CREATE INDEX IF NOT EXISTS idx_bill_refs_ledger_status ON bill_references(ledger_id, status);
