/**
 * auditDiffLabels.ts
 * ---------------------------------------------------------------------------
 * Split from auditDiffHumanizer.ts (Batch 1). Label + technical-key tables
 * and the value formatter. Pure, no external deps.
 * ---------------------------------------------------------------------------
 */
export interface HumanizeLookups {
  ledgersById?: Record<string, { name: string } | undefined>;
  stockItemsById?: Record<string, { name: string } | undefined>;
  groupsById?: Record<string, { name: string } | undefined>;
  godownsById?: Record<string, { name: string } | undefined>;
  unitsById?: Record<string, { name: string } | undefined>;
}

export const TECHNICAL_KEYS = new Set<string>([
  'id', 'voucher_id', 'entry_id', 'voucher_entry_id', 'created_at', 'updated_at',
  'updated_by', 'version', 'row_hash', 'hash', 'sha256', 'external_guid', 'row_version',
]);

export const LABEL_OVERRIDES: Record<string, string> = {
  voucher_type: 'Voucher Type', voucher_number: 'Voucher Number', voucher_date: 'Date',
  date: 'Date', party_ledger_id: 'Party', ledger_id: 'Ledger', amount_paise: 'Amount',
  total_paise: 'Total', subtotal_paise: 'Subtotal', cgst_paise: 'CGST', sgst_paise: 'SGST',
  igst_paise: 'IGST', round_off_paise: 'Round Off', taxable_paise: 'Taxable Value',
  narration: 'Narration', reference_no: 'Reference No.', reference_date: 'Reference Date',
  is_cancelled: 'Cancelled', is_optional: 'Optional', is_post_dated: 'Post-dated',
  qty_milli: 'Quantity', rate_paise: 'Rate', discount_percent: 'Discount %',
  gst_rate_percent: 'GST %', item_id: 'Item', godown_id: 'Godown', unit_id: 'Unit',
  group_id: 'Group', name: 'Name', gstin: 'GSTIN', state_code: 'State Code',
  place_of_supply: 'Place of Supply', export_type: 'Export Type',
};

export function prettyLabel(key: string): string {
  if (LABEL_OVERRIDES[key]) return LABEL_OVERRIDES[key];
  return key.split('_').filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

export function lookupName(
  lk: HumanizeLookups,
  kind: 'ledger' | 'item' | 'group' | 'godown' | 'unit',
  id: string,
): string | null {
  if (!id) return null;
  const map = kind === 'ledger' ? lk.ledgersById
    : kind === 'item' ? lk.stockItemsById
    : kind === 'group' ? lk.groupsById
    : kind === 'godown' ? lk.godownsById
    : lk.unitsById;
  return map?.[id]?.name ?? null;
}