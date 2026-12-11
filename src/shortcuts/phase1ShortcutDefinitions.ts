import type { ShortcutDef } from './shortcutTypes';

/**
 * Report-screen and voucher-type shortcuts that used to be hard-coded inside screens.
 * Every key here is read by the screens through the registry (AGENTS.md rule 17).
 * F8 belongs to Sales everywhere, so Columnar and Valuation moved to Alt+F8 and Alt+F9.
 * See docs/DECISIONS.md, entry "Phase 1: F8 means Sales everywhere".
 */
export const PHASE1_SHORTCUTS: ShortcutDef[] = [
  {
    id: 'report_columnar',
    action: 'open_columnar_register',
    keyCombo: 'Alt+F8',
    label: 'Columnar Register',
    description: 'Open the Columnar register and pivot-ready Excel from Day Book or Ledger Statement',
    category: 'Report',
    scope: 'report',
    key: 'F8',
    altKey: true,
    allowInInputs: false
  },
  {
    id: 'report_voucher_types',
    action: 'open_report_voucher_types',
    keyCombo: 'Alt+V',
    label: 'Voucher Types Filter',
    description: 'Pick one voucher type to show in the Day Book',
    category: 'Report',
    scope: 'report',
    key: 'v',
    altKey: true,
    allowInInputs: false
  },
  {
    id: 'report_valuation_mode',
    action: 'toggle_valuation_mode',
    keyCombo: 'Alt+F9',
    label: 'Costing Method Column',
    description: 'Show or hide the costing method column in Stock Summary',
    category: 'Report',
    scope: 'report',
    key: 'F9',
    altKey: true,
    allowInInputs: false
  },
  {
    id: 'report_movement_matrix',
    action: 'open_movement_matrix',
    keyCombo: 'Alt+M',
    label: 'Movement & Margin Matrix',
    description: 'Open the item movement and margin matrix from Stock Summary',
    category: 'Report',
    scope: 'report',
    key: 'm',
    altKey: true,
    allowInInputs: false
  },
  {
    id: 'voucher_type_switcher',
    action: 'open_voucher_type_switcher',
    keyCombo: 'F10',
    label: 'Other Voucher Types',
    description: 'Open the full list of voucher types from a voucher screen',
    category: 'Voucher',
    scope: 'voucher',
    key: 'F10',
    allowInInputs: true
  },
  {
    id: 'alt_f7_stock_journal',
    action: 'open_stock_journal',
    keyCombo: 'Alt+F7',
    label: 'Stock Journal',
    description: 'Move stock between godowns or adjust stock without a sale or purchase',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F7',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_n_einvoice_center',
    action: 'open_einvoice_center',
    keyCombo: 'Alt+N',
    label: 'e-Invoice Center',
    description: 'Open the e-Invoice Center to prepare and bulk-export IRP JSON files',
    category: 'Global',
    scope: 'global',
    key: 'n',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_w_eway_center',
    action: 'open_eway_center',
    keyCombo: 'Alt+W',
    label: 'E-Way Bill Center',
    description: 'Open the E-Way Bill Center to prepare, bulk-export, and track E-Way Bills',
    category: 'Global',
    scope: 'global',
    key: 'w',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_y_party_item_analysis',
    action: 'open_party_item_analysis',
    keyCombo: 'Alt+Y',
    label: 'Party-Item Analysis',
    description: 'Open Party-Item Analysis with effective rates, returns, and margin',
    category: 'Global',
    scope: 'global',
    key: 'y',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_shift_m_movement_analysis',
    action: 'open_movement_analysis',
    keyCombo: 'Alt+Shift+M',
    label: 'Stock Movement Analysis',
    description: 'Open Stock Movement & Godown Transfer Analysis',
    category: 'Global',
    scope: 'global',
    key: 'm',
    altKey: true,
    shiftKey: true,
    allowInInputs: true
  }
];

const reportMode = (
  id: string, action: string, keyCombo: string, key: string, overrides: string,
  label: string, description: string, altKey = false
): ShortcutDef => ({
  id, action, keyCombo, label, description, category: 'Report', scope: 'report',
  key, altKey: altKey || undefined, allowInInputs: true, overrides
});

/**
 * Report view modes. These keys open vouchers everywhere else (F4 Contra, F5 Payment, F6 Receipt,
 * F7 Journal, Alt+F5 Debit Note). Inside a report that handles the mode they change the view.
 * Each one declares the global key it replaces, so the clash test can tell a planned override
 * from an accident. Reports that do not handle the mode leave the key to the voucher shortcut.
 */
export const REPORT_MODE_SHORTCUTS: ShortcutDef[] = [
  reportMode('report_group_mode', 'report_group_mode', 'F4', 'F4', 'f4_contra', 'Group View', 'Show the report grouped'),
  reportMode('report_ledger_mode', 'report_ledger_mode', 'F5', 'F5', 'f5_payment', 'Ledger / Item View', 'Show the report by ledger or item'),
  reportMode('report_monthly_mode', 'report_monthly_mode', 'F6', 'F6', 'f6_receipt', 'Monthly View', 'Show the report month by month'),
  reportMode('report_show_profit', 'report_show_profit', 'F7', 'F7', 'f7_journal', 'Show Average Rate / Profit', 'Show or hide the average rate column in Stock Summary'),
  reportMode('report_detailed_alt', 'report_detailed_alt', 'Alt+F5', 'F5', 'alt_f5_debit_note', 'Detailed / Condensed', 'Switch between detailed and condensed view', true),
  {
    id: 'report_change_view',
    action: 'open_report_change_view',
    keyCombo: 'Ctrl+H',
    label: 'Change View',
    description: 'Switch period view (Daily to Yearly), voucher filter, or related reports',
    category: 'Report',
    scope: 'report',
    key: 'h',
    ctrlKey: true,
    allowInInputs: true,
    overrides: 'ctrl_h_mode'
  }
];
