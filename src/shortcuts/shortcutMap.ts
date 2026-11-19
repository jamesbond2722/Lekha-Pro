export type ShortcutCategory = 'Tabs' | 'FunctionRibbon' | 'Global' | 'Gateway';

export interface ShortcutDef {
  id: string;
  keyCombo: string;
  label: string;
  description: string;
  category: ShortcutCategory;
}

export const SHORTCUT_DEFINITIONS: ShortcutDef[] = [
  // Workspace Tab Navigation
  {
    id: 'tab_next',
    keyCombo: 'Ctrl+Tab',
    label: 'Next Tab',
    description: 'Switch to next open workspace tab',
    category: 'Tabs'
  },
  {
    id: 'tab_prev',
    keyCombo: 'Ctrl+Shift+Tab',
    label: 'Previous Tab',
    description: 'Switch to previous workspace tab',
    category: 'Tabs'
  },
  {
    id: 'tab_close',
    keyCombo: 'Ctrl+W',
    label: 'Close Tab',
    description: 'Close the currently active tab',
    category: 'Tabs'
  },
  {
    id: 'tab_home',
    keyCombo: 'Alt+0',
    label: 'Jump to Home',
    description: 'Focus the pinned Home dashboard tab',
    category: 'Tabs'
  },
  {
    id: 'tab_jump_1_9',
    keyCombo: 'Alt+1 .. Alt+9',
    label: 'Jump to Tab N',
    description: 'Switch directly to tab by position number',
    category: 'Tabs'
  },

  // Function Ribbon Keys (F2 to F11)
  {
    id: 'f2_date',
    keyCombo: 'F2',
    label: 'Date',
    description: 'Change voucher or reporting date',
    category: 'FunctionRibbon'
  },
  {
    id: 'f4_contra',
    keyCombo: 'F4',
    label: 'Contra',
    description: 'Bank deposit, withdrawal or inter-bank transfer',
    category: 'FunctionRibbon'
  },
  {
    id: 'f5_payment',
    keyCombo: 'F5',
    label: 'Payment',
    description: 'Money paid out for vendor bills or office expenses',
    category: 'FunctionRibbon'
  },
  {
    id: 'f6_receipt',
    keyCombo: 'F6',
    label: 'Receipt',
    description: 'Money received from clients, buyers or income',
    category: 'FunctionRibbon'
  },
  {
    id: 'f7_journal',
    keyCombo: 'F7',
    label: 'Journal',
    description: 'Adjustment, depreciation, and year-end entries',
    category: 'FunctionRibbon'
  },
  {
    id: 'f8_sales',
    keyCombo: 'F8',
    label: 'Sales',
    description: 'B2B / B2C Tax Invoice with Stock Items and GST splits',
    category: 'FunctionRibbon'
  },
  {
    id: 'f9_purchase',
    keyCombo: 'F9',
    label: 'Purchase',
    description: 'Inward supply, vendor bills and stock inventory addition',
    category: 'FunctionRibbon'
  },
  {
    id: 'f11_features',
    keyCombo: 'F11',
    label: 'Features / Plugins',
    description: 'Thermal POS, WhatsApp Share, Custom Billing Columns',
    category: 'FunctionRibbon'
  },

  // Global Action Shortcuts
  {
    id: 'goto_search',
    keyCombo: 'Alt+G',
    label: 'Go To',
    description: 'Universal search for any report, voucher, customer or item',
    category: 'Global'
  },
  {
    id: 'master_create',
    keyCombo: 'Alt+C',
    label: 'Create Master',
    description: 'Quick creation modal for Ledgers or Stock Items',
    category: 'Global'
  },
  {
    id: 'voucher_save',
    keyCombo: 'Ctrl+A',
    label: 'Save Voucher',
    description: 'Quick-save active voucher when balanced',
    category: 'Global'
  },
  {
    id: 'modal_close_back',
    keyCombo: 'Esc',
    label: 'Cancel / Back',
    description: 'Close active modal, cancel dialog or navigate back',
    category: 'Global'
  },
  {
    id: 'shortcuts_help',
    keyCombo: '?',
    label: 'Shortcuts Help',
    description: 'Open keyboard shortcuts cheatsheet window',
    category: 'Global'
  },

  // Gateway Letter Hotkeys
  { id: 'gw_c', keyCombo: 'C', label: 'Create Master', description: 'Create ledger or stock item', category: 'Gateway' },
  { id: 'gw_a', keyCombo: 'A', label: 'Alter Masters', description: 'Open Chart of Accounts / Masters list', category: 'Gateway' },
  { id: 'gw_v', keyCombo: 'V', label: 'Vouchers Entry', description: 'Open new sales voucher entry', category: 'Gateway' },
  { id: 'gw_d', keyCombo: 'D', label: 'Day Book', description: 'Open chronological transaction register', category: 'Gateway' },
  { id: 'gw_b', keyCombo: 'B', label: 'Balance Sheet', description: 'Open financial balance sheet report', category: 'Gateway' },
  { id: 'gw_p', keyCombo: 'P', label: 'Profit & Loss', description: 'Open profit and loss account report', category: 'Gateway' },
  { id: 'gw_t', keyCombo: 'T', label: 'Trial Balance', description: 'Open debit and credit trial balance', category: 'Gateway' },
  { id: 'gw_s', keyCombo: 'S', label: 'Stock Summary', description: 'Open stock inventory summary report', category: 'Gateway' },
  { id: 'gw_g', keyCombo: 'G', label: 'GST Summary', description: 'Open GSTR-1 and GSTR-3B tax summary', category: 'Gateway' },
  { id: 'gw_u', keyCombo: 'U', label: 'Utilities', description: 'Open Tally XML export and migration', category: 'Gateway' }
];

export const getShortcutsByCategory = (category: ShortcutCategory): ShortcutDef[] => {
  return SHORTCUT_DEFINITIONS.filter(s => s.category === category);
};
