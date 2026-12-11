export interface ColumnDoc {
  name: string;
  type: 'TEXT' | 'INTEGER';
  meaning: string;
  units?: string;
}

export interface TableDoc {
  table: string;
  description: string;
  columns: ColumnDoc[];
}

export const PLUGIN_DATA_DICTIONARY: TableDoc[] = [
  {
    table: 'vouchers',
    description: 'Posted and draft accounting/inventory vouchers (Sales, Purchase, Receipt, Payment, Journal, Contra, Credit Note, Debit Note).',
    columns: [
      { name: 'id', type: 'TEXT', meaning: 'Unique voucher identifier' },
      { name: 'voucher_type', type: 'TEXT', meaning: 'Voucher type name (Sales, Purchase, Receipt, Payment, Journal, Contra, Credit Note, Debit Note)' },
      { name: 'voucher_number', type: 'TEXT', meaning: 'Sequential voucher number shown on invoices' },
      { name: 'date', type: 'TEXT', meaning: 'Voucher date in ISO format YYYY-MM-DD' },
      { name: 'party_ledger_id', type: 'TEXT', meaning: 'Foreign key to ledgers.id for customer or supplier' },
      { name: 'reference_no', type: 'TEXT', meaning: 'Supplier bill number or customer PO reference' },
      { name: 'narration', type: 'TEXT', meaning: 'Voucher narration / description' },
      { name: 'subtotal_paise', type: 'INTEGER', meaning: 'Taxable subtotal before GST', units: 'integer paise (rupees x 100)' },
      { name: 'cgst_paise', type: 'INTEGER', meaning: 'Central GST amount', units: 'integer paise (rupees x 100)' },
      { name: 'sgst_paise', type: 'INTEGER', meaning: 'State/UT GST amount', units: 'integer paise (rupees x 100)' },
      { name: 'igst_paise', type: 'INTEGER', meaning: 'Integrated GST amount', units: 'integer paise (rupees x 100)' },
      { name: 'total_paise', type: 'INTEGER', meaning: 'Grand total voucher amount', units: 'integer paise (rupees x 100)' },
      { name: 'is_interstate', type: 'INTEGER', meaning: '1 if inter-state IGST supply, 0 if intra-state CGST+SGST' },
      { name: 'is_rcm', type: 'INTEGER', meaning: '1 if Reverse Charge Mechanism applies, else 0' },
      { name: 'is_cancelled', type: 'INTEGER', meaning: '1 if voucher is void/cancelled (always filter is_cancelled = 0 for active totals)' },
      { name: 'is_optional', type: 'INTEGER', meaning: '1 if memo/optional draft (always filter is_optional = 0 for posted books)' },
    ],
  },
  {
    table: 'voucher_entries',
    description: 'Double-entry Debit (Dr) and Credit (Cr) accounting lines belonging to vouchers.',
    columns: [
      { name: 'id', type: 'TEXT', meaning: 'Unique entry line identifier' },
      { name: 'voucher_id', type: 'TEXT', meaning: 'Foreign key to vouchers.id' },
      { name: 'ledger_id', type: 'TEXT', meaning: 'Foreign key to ledgers.id' },
      { name: 'type', type: 'TEXT', meaning: '"Dr" for Debit or "Cr" for Credit' },
      { name: 'amount_paise', type: 'INTEGER', meaning: 'Entry line amount', units: 'integer paise (rupees x 100)' },
      { name: 'voucher_date', type: 'TEXT', meaning: 'Voucher date in YYYY-MM-DD' },
    ],
  },
  {
    table: 'ledgers',
    description: 'Chart of accounts ledgers (customers, suppliers, bank/cash, income, expense, tax ledgers).',
    columns: [
      { name: 'id', type: 'TEXT', meaning: 'Unique ledger identifier' },
      { name: 'name', type: 'TEXT', meaning: 'Ledger account name' },
      { name: 'group_id', type: 'TEXT', meaning: 'Foreign key to account_groups.id' },
      { name: 'gstin', type: 'TEXT', meaning: '15-character GSTIN if registered' },
      { name: 'state_code', type: 'TEXT', meaning: '2-digit Indian state code (e.g. "29" for Karnataka)' },
      { name: 'opening_balance_paise', type: 'INTEGER', meaning: 'Opening balance at start of books', units: 'integer paise (rupees x 100)' },
      { name: 'opening_balance_type', type: 'TEXT', meaning: '"Dr" or "Cr"' },
      { name: 'credit_period_days', type: 'INTEGER', meaning: 'Allowed credit days for due-date aging' },
      { name: 'is_active', type: 'INTEGER', meaning: '1 if active, 0 if archived' },
    ],
  },
  {
    table: 'account_groups',
    description: 'Account groups (Sundry Debtors, Sundry Creditors, Sales Accounts, Purchase Accounts, Cash-in-Hand, Bank Accounts, etc.).',
    columns: [
      { name: 'id', type: 'TEXT', meaning: 'Unique group identifier' },
      { name: 'name', type: 'TEXT', meaning: 'Account group name' },
      { name: 'nature', type: 'TEXT', meaning: 'Asset, Liability, Income, or Expense' },
    ],
  },
  {
    table: 'stock_items',
    description: 'Inventory items and services with HSN/SAC, GST rate, and reorder thresholds.',
    columns: [
      { name: 'id', type: 'TEXT', meaning: 'Unique stock item identifier' },
      { name: 'name', type: 'TEXT', meaning: 'Item display name' },
      { name: 'hsn_code', type: 'TEXT', meaning: 'HSN or SAC classification code' },
      { name: 'gst_rate_percent', type: 'INTEGER', meaning: 'GST slab percentage (e.g. 5, 12, 18, 28)' },
      { name: 'opening_qty_milli', type: 'INTEGER', meaning: 'Opening stock quantity', units: 'integer qty_milli (1 unit = 1000)' },
      { name: 'reorder_level_milli', type: 'INTEGER', meaning: 'Minimum stock threshold before reordering', units: 'integer qty_milli (1 unit = 1000)' },
      { name: 'standard_selling_price_paise', type: 'INTEGER', meaning: 'Default selling rate', units: 'integer paise (rupees x 100)' },
      { name: 'standard_purchase_price_paise', type: 'INTEGER', meaning: 'Default purchase rate', units: 'integer paise (rupees x 100)' },
      { name: 'is_active', type: 'INTEGER', meaning: '1 if active' },
    ],
  },
  {
    table: 'stock_movements',
    description: 'Item-wise inventory lines recorded on Sales, Purchase, Credit Note, Debit Note, and Stock Journals.',
    columns: [
      { name: 'id', type: 'TEXT', meaning: 'Unique movement identifier' },
      { name: 'voucher_id', type: 'TEXT', meaning: 'Foreign key to vouchers.id' },
      { name: 'item_id', type: 'TEXT', meaning: 'Foreign key to stock_items.id' },
      { name: 'qty_milli', type: 'INTEGER', meaning: 'Line item quantity', units: 'integer qty_milli (1 unit = 1000)' },
      { name: 'rate_paise', type: 'INTEGER', meaning: 'Unit rate excluding GST', units: 'integer paise (rupees x 100)' },
      { name: 'amount_paise', type: 'INTEGER', meaning: 'Net taxable line amount', units: 'integer paise (rupees x 100)' },
      { name: 'gst_rate_percent', type: 'INTEGER', meaning: 'Line GST percentage' },
    ],
  },
];

export function formatDataDictionaryMarkdown(): string {
  const lines: string[] = ['## Allowed Read-Only Database Tables & Columns', ''];
  for (const tbl of PLUGIN_DATA_DICTIONARY) {
    lines.push(`### Table \`${tbl.table}\``);
    lines.push(tbl.description);
    for (const col of tbl.columns) {
      const unitNote = col.units ? ` [${col.units}]` : '';
      lines.push(`- \`${col.name}\` (${col.type}): ${col.meaning}${unitNote}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
