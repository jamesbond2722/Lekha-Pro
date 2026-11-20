export type ShortcutScope = 'global' | 'list' | 'voucher' | 'report';
export type ShortcutCategory = 'Tabs' | 'FunctionRibbon' | 'Global' | 'Gateway' | 'Voucher' | 'List' | 'Report';

export interface ShortcutDef {
  id: string;
  action: string;
  keyCombo: string;
  label: string;
  description: string;
  category: ShortcutCategory;
  scope: ShortcutScope;
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  allowInInputs?: boolean;
}

export const SHORTCUT_DEFINITIONS: ShortcutDef[] = [
  // Workspace Tab Navigation (Global)
  {
    id: 'tab_next',
    action: 'tab_next',
    keyCombo: 'Ctrl+Tab',
    label: 'Next Tab',
    description: 'Switch to next open workspace tab',
    category: 'Tabs',
    scope: 'global',
    key: 'Tab',
    ctrlKey: true,
    shiftKey: false,
    allowInInputs: true
  },
  {
    id: 'tab_prev',
    action: 'tab_prev',
    keyCombo: 'Ctrl+Shift+Tab',
    label: 'Previous Tab',
    description: 'Switch to previous workspace tab',
    category: 'Tabs',
    scope: 'global',
    key: 'Tab',
    ctrlKey: true,
    shiftKey: true,
    allowInInputs: true
  },
  {
    id: 'tab_close',
    action: 'tab_close',
    keyCombo: 'Ctrl+W',
    label: 'Close Tab',
    description: 'Close the currently active tab',
    category: 'Tabs',
    scope: 'global',
    key: 'w',
    ctrlKey: true,
    allowInInputs: true
  },
  {
    id: 'tab_home',
    action: 'tab_home',
    keyCombo: 'Alt+0',
    label: 'Jump to Home',
    description: 'Focus the pinned Home dashboard tab',
    category: 'Tabs',
    scope: 'global',
    key: '0',
    altKey: true,
    allowInInputs: true
  },

  // Function Ribbon Keys (F1 to F11)
  {
    id: 'f1_help',
    action: 'show_help',
    keyCombo: 'F1',
    label: 'Help / Shortcuts',
    description: 'Open keyboard shortcuts cheatsheet window',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F1',
    allowInInputs: true
  },
  {
    id: 'ctrl_slash_help',
    action: 'show_help',
    keyCombo: 'Ctrl+/',
    label: 'Help / Shortcuts',
    description: 'Open keyboard shortcuts cheatsheet window',
    category: 'FunctionRibbon',
    scope: 'global',
    key: '/',
    ctrlKey: true,
    allowInInputs: true
  },
  {
    id: 'f2_date',
    action: 'change_date',
    keyCombo: 'F2',
    label: 'Date',
    description: 'Change voucher or reporting date',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F2',
    allowInInputs: true
  },
  {
    id: 'f4_contra',
    action: 'open_contra',
    keyCombo: 'F4',
    label: 'Contra',
    description: 'Bank deposit, withdrawal or inter-bank transfer',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F4',
    allowInInputs: true
  },
  {
    id: 'f5_payment',
    action: 'open_payment',
    keyCombo: 'F5',
    label: 'Payment',
    description: 'Money paid out for vendor bills or office expenses',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F5',
    allowInInputs: true
  },
  {
    id: 'f6_receipt',
    action: 'open_receipt',
    keyCombo: 'F6',
    label: 'Receipt',
    description: 'Money received from clients, buyers or income',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F6',
    allowInInputs: true
  },
  {
    id: 'f7_journal',
    action: 'open_journal',
    keyCombo: 'F7',
    label: 'Journal',
    description: 'Adjustment, depreciation, and year-end entries',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F7',
    allowInInputs: true
  },
  {
    id: 'f8_sales',
    action: 'open_sales',
    keyCombo: 'F8',
    label: 'Sales',
    description: 'B2B / B2C Tax Invoice with Stock Items and GST splits',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F8',
    allowInInputs: true
  },
  {
    id: 'f9_purchase',
    action: 'open_purchase',
    keyCombo: 'F9',
    label: 'Purchase',
    description: 'Inward supply, vendor bills and stock inventory addition',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F9',
    allowInInputs: true
  },
  {
    id: 'f11_features',
    action: 'open_plugins',
    keyCombo: 'F11',
    label: 'Features / Plugins',
    description: 'Thermal POS, WhatsApp Share, Custom Billing Columns',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F11',
    allowInInputs: true
  },

  // Global Action Shortcuts
  {
    id: 'goto_search',
    action: 'open_goto',
    keyCombo: 'Alt+G',
    label: 'Go To',
    description: 'Universal search for any report, voucher, customer or item',
    category: 'Global',
    scope: 'global',
    key: 'g',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'master_create',
    action: 'create_master',
    keyCombo: 'Alt+C',
    label: 'Create Master',
    description: 'Quick creation modal for Ledgers or Stock Items',
    category: 'Global',
    scope: 'global',
    key: 'c',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'voucher_save',
    action: 'save_voucher',
    keyCombo: 'Ctrl+A',
    label: 'Save Voucher',
    description: 'Quick-save active voucher when balanced',
    category: 'Voucher',
    scope: 'voucher',
    key: 'a',
    ctrlKey: true,
    allowInInputs: true
  },
  {
    id: 'modal_close_back',
    action: 'cancel_or_back',
    keyCombo: 'Esc',
    label: 'Cancel / Back',
    description: 'Close active modal, cancel dialog or navigate back',
    category: 'Global',
    scope: 'global',
    key: 'Escape',
    allowInInputs: true
  },
  {
    id: 'shortcuts_help',
    action: 'show_help',
    keyCombo: '?',
    label: 'Shortcuts Help',
    description: 'Open keyboard shortcuts cheatsheet window',
    category: 'Global',
    scope: 'global',
    key: '?',
    allowInInputs: false
  },

  // Gateway Letter Hotkeys
  { id: 'gw_c', action: 'gw_create', keyCombo: 'C', label: 'Create Master', description: 'Create ledger or stock item', category: 'Gateway', scope: 'global', key: 'c', allowInInputs: false },
  { id: 'gw_a', action: 'gw_alter', keyCombo: 'A', label: 'Alter Masters', description: 'Open Chart of Accounts / Masters list', category: 'Gateway', scope: 'global', key: 'a', allowInInputs: false },
  { id: 'gw_v', action: 'gw_vouchers', keyCombo: 'V', label: 'Vouchers Entry', description: 'Open new sales voucher entry', category: 'Gateway', scope: 'global', key: 'v', allowInInputs: false },
  { id: 'gw_d', action: 'gw_daybook', keyCombo: 'D', label: 'Day Book', description: 'Open chronological transaction register', category: 'Gateway', scope: 'global', key: 'd', allowInInputs: false },
  { id: 'gw_b', action: 'gw_balance_sheet', keyCombo: 'B', label: 'Balance Sheet', description: 'Open financial balance sheet report', category: 'Gateway', scope: 'global', key: 'b', allowInInputs: false },
  { id: 'gw_p', action: 'gw_pnl', keyCombo: 'P', label: 'Profit & Loss', description: 'Open profit and loss account report', category: 'Gateway', scope: 'global', key: 'p', allowInInputs: false },
  { id: 'gw_t', action: 'gw_trial_balance', keyCombo: 'T', label: 'Trial Balance', description: 'Open debit and credit trial balance', category: 'Gateway', scope: 'global', key: 't', allowInInputs: false },
  { id: 'gw_s', action: 'gw_stock_summary', keyCombo: 'S', label: 'Stock Summary', description: 'Open stock inventory summary report', category: 'Gateway', scope: 'global', key: 's', allowInInputs: false },
  { id: 'gw_g', action: 'gw_gst_summary', keyCombo: 'G', label: 'GST Summary', description: 'Open GSTR-1 and GSTR-3B tax summary', category: 'Gateway', scope: 'global', key: 'g', allowInInputs: false },
  { id: 'gw_u', action: 'gw_utilities', keyCombo: 'U', label: 'Utilities', description: 'Open Tally XML export and migration', category: 'Gateway', scope: 'global', key: 'u', allowInInputs: false }
];
