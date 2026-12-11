/**
 * LekhaPro: Phase P12 — Built-In Starter Check & Proposer Add-Ons
 * Every add-on is strictly read-only SQL. Proposers attach declarative proposals
 * that land in Proposed Entries (P8) for human review before posting.
 */

import type { PluginKind, PluginProposalSpec } from './pluginTypes';

export interface StarterProposerPlugin {
  id: string;
  name: string;
  kind: PluginKind;
  whatItDoes: string;
  whatItReads: string;
  whatItMayPropose: string;
  sql: string;
  columns: Array<{
    key: string;
    label: string;
    align?: 'left' | 'right';
    format?: 'number' | 'paise' | 'qty_milli' | 'date' | 'text';
  }>;
  proposal?: PluginProposalSpec | null;
}

export const STARTER_PROPOSER_PLUGINS: StarterProposerPlugin[] = [
  {
    id: 'starter_neg_stock_opening',
    name: 'Negative Stock Opening Fixer',
    kind: 'proposer',
    whatItDoes: 'Finds stock items whose opening quantity is below zero.',
    whatItReads: 'stock_items (read-only)',
    whatItMayPropose: 'stockOpeningSet draft resetting negative opening quantity to 0 (with undo).',
    sql: `SELECT id AS item_id, name AS item_name, opening_qty_milli, 0 AS new_qty_milli, MAX(0, opening_value_paise) AS new_value_paise
          FROM stock_items WHERE is_active = 1 AND opening_qty_milli < 0 ORDER BY opening_qty_milli ASC`,
    columns: [
      { key: 'item_name', label: 'Stock Item', align: 'left', format: 'text' },
      { key: 'opening_qty_milli', label: 'Current Opening Qty', align: 'right', format: 'qty_milli' },
      { key: 'new_qty_milli', label: 'Proposed Qty', align: 'right', format: 'qty_milli' },
      { key: 'new_value_paise', label: 'Proposed Value', align: 'right', format: 'paise' }
    ],
    proposal: {
      type: 'stockOpeningSet',
      rowKeyColumn: 'item_id',
      itemColumn: 'item_id',
      itemNameColumn: 'item_name',
      openingQtyMilliColumn: 'new_qty_milli',
      openingValuePaiseColumn: 'new_value_paise'
    }
  },
  {
    id: 'starter_rule37_180d',
    name: 'Unpaid Supplier Bills > 180 Days (Rule 37)',
    kind: 'proposer',
    whatItDoes: 'Identifies purchase bills unpaid for more than 180 days that may require GST ITC reversal.',
    whatItReads: 'vouchers, ledgers (read-only)',
    whatItMayPropose: 'Balanced Journal draft (Dr ITC Reversal Expense, Cr Input GST).',
    sql: `SELECT v.id AS voucher_id, v.voucher_number, v.date, v.total_amount_paise AS diff_paise
          FROM vouchers v WHERE v.is_cancelled = 0 AND v.voucher_type = 'Purchase'
          AND julianday('now') - julianday(v.date) > 180 ORDER BY v.date ASC`,
    columns: [
      { key: 'voucher_number', label: 'Bill No', align: 'left', format: 'text' },
      { key: 'date', label: 'Bill Date', align: 'left', format: 'date' },
      { key: 'diff_paise', label: 'Bill Amount', align: 'right', format: 'paise' }
    ],
    proposal: {
      type: 'voucherDraft',
      voucherType: 'Journal',
      narration: 'Rule 37 ITC reversal for supplier bill unpaid > 180 days',
      rowKeyColumn: 'voucher_id',
      lines: [
        { ledger: { name: 'ITC Reversal Expense' }, side: 'Dr', amount: { column: 'diff_paise' } },
        { ledger: { name: 'Input IGST' }, side: 'Cr', amount: { column: 'diff_paise' } }
      ]
    }
  },
  {
    id: 'starter_small_balances',
    name: 'Small Party Balances Write-Off (< ₹100)',
    kind: 'proposer',
    whatItDoes: 'Finds tiny lingering party balances below ₹100.',
    whatItReads: 'ledgers, account_groups (read-only)',
    whatItMayPropose: 'Balanced Journal draft writing off small balances to Discount / Write-off.',
    sql: `SELECT l.id AS ledger_id, l.name AS party_name, ABS(l.opening_balance_paise) AS diff_paise
          FROM ledgers l JOIN account_groups g ON l.group_id = g.id
          WHERE g.name IN ('Sundry Debtors', 'Sundry Creditors')
          AND ABS(l.opening_balance_paise) BETWEEN 1 AND 10000`,
    columns: [
      { key: 'party_name', label: 'Party Ledger', align: 'left', format: 'text' },
      { key: 'diff_paise', label: 'Small Balance', align: 'right', format: 'paise' }
    ],
    proposal: {
      type: 'voucherDraft',
      voucherType: 'Journal',
      narration: 'Small balance write-off',
      rowKeyColumn: 'ledger_id',
      lines: [
        { ledger: { name: 'Round Off / Small Write-Off' }, side: 'Dr', amount: { column: 'diff_paise' } },
        { ledger: { column: 'ledger_id' }, side: 'Cr', amount: { column: 'diff_paise' } }
      ]
    }
  },
  {
    id: 'starter_roundoff_outliers',
    name: 'Round-Off Outliers Check',
    kind: 'check',
    whatItDoes: 'Flags vouchers with unusually large round-off postings (> ₹5).',
    whatItReads: 'voucher_entries, ledgers, vouchers (read-only)',
    whatItMayPropose: 'Check only — review highlighted vouchers directly.',
    sql: `SELECT v.voucher_number, v.date, l.name AS ledger_name, ve.amount_paise
          FROM voucher_entries ve JOIN vouchers v ON ve.voucher_id = v.id JOIN ledgers l ON ve.ledger_id = l.id
          WHERE v.is_cancelled = 0 AND LOWER(l.name) LIKE '%round%' AND ve.amount_paise > 500`,
    columns: [
      { key: 'voucher_number', label: 'Voucher #', align: 'left', format: 'text' },
      { key: 'date', label: 'Date', align: 'left', format: 'date' },
      { key: 'ledger_name', label: 'Ledger', align: 'left', format: 'text' },
      { key: 'amount_paise', label: 'Round-Off', align: 'right', format: 'paise' }
    ],
    proposal: null
  },
  {
    id: 'starter_missing_narration',
    name: 'Missing Narration Check',
    kind: 'check',
    whatItDoes: 'Lists posted vouchers that have an empty narration.',
    whatItReads: 'vouchers (read-only)',
    whatItMayPropose: 'Check only — open vouchers to add narrations.',
    sql: `SELECT voucher_type, voucher_number, date, total_amount_paise
          FROM vouchers WHERE is_cancelled = 0 AND TRIM(COALESCE(narration, '')) = '' ORDER BY date DESC LIMIT 200`,
    columns: [
      { key: 'voucher_type', label: 'Type', align: 'left', format: 'text' },
      { key: 'voucher_number', label: 'Voucher #', align: 'left', format: 'text' },
      { key: 'date', label: 'Date', align: 'left', format: 'date' },
      { key: 'total_amount_paise', label: 'Amount', align: 'right', format: 'paise' }
    ],
    proposal: null
  },
  {
    id: 'starter_duplicate_ledgers',
    name: 'Duplicate Ledger Names Check',
    kind: 'check',
    whatItDoes: 'Finds ledgers with similar normalized names for review in Reconciliation Workbench.',
    whatItReads: 'ledgers (read-only)',
    whatItMayPropose: 'Check only — review in Reconciliation Workbench.',
    sql: `SELECT LOWER(TRIM(name)) AS norm_name, COUNT(*) AS dup_count FROM ledgers GROUP BY LOWER(TRIM(name)) HAVING COUNT(*) > 1`,
    columns: [
      { key: 'norm_name', label: 'Ledger Name', align: 'left', format: 'text' },
      { key: 'dup_count', label: 'Count', align: 'right', format: 'number' }
    ],
    proposal: null
  },
  {
    id: 'starter_cash_anomaly',
    name: 'Cash Balance Anomaly Check',
    kind: 'check',
    whatItDoes: 'Flags Cash-in-Hand ledgers with high opening balances (possible missing Contra deposits).',
    whatItReads: 'ledgers, account_groups (read-only)',
    whatItMayPropose: 'Check only — verify bank deposit Contra vouchers.',
    sql: `SELECT l.name AS ledger_name, l.opening_balance_paise FROM ledgers l JOIN account_groups g ON l.group_id = g.id
          WHERE LOWER(g.name) LIKE '%cash%' AND l.opening_balance_paise > 2000000`,
    columns: [
      { key: 'ledger_name', label: 'Cash Ledger', align: 'left', format: 'text' },
      { key: 'opening_balance_paise', label: 'Opening Balance', align: 'right', format: 'paise' }
    ],
    proposal: null
  }
];
