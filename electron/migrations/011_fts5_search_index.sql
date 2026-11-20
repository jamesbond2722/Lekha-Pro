-- Migration 011: Global Full-Text Search Index (FTS5)
-- Provides instant millisecond search across ledgers, stock items, and vouchers for Alt+G and lists

CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
  kind UNINDEXED,
  ref_id UNINDEXED,
  title,
  subtitle,
  search_text
);

-- Backfill existing Ledgers
INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
SELECT 
  'ledger',
  l.id,
  l.name,
  g.name,
  l.name || ' ' || COALESCE(l.alias, '') || ' ' || g.name || ' ' || COALESCE(l.gstin, '') || ' ' || COALESCE(l.pan, '')
FROM ledgers l
JOIN account_groups g ON l.group_id = g.id;

-- Backfill existing Stock Items
INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
SELECT 
  'stock_item',
  s.id,
  s.name,
  COALESCE(u.symbol, 'Pcs'),
  s.name || ' ' || COALESCE(s.alias, '') || ' ' || s.hsn_code
FROM stock_items s
LEFT JOIN units u ON s.unit_id = u.id;

-- Backfill existing Vouchers
INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
SELECT 
  'voucher',
  v.id,
  v.voucher_number,
  v.voucher_type || ' • ' || v.date,
  v.voucher_number || ' ' || v.voucher_type || ' ' || COALESCE(v.narration, '') || ' ' || COALESCE(v.reference_no, '')
FROM vouchers v;
