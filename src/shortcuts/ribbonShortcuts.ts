import { ShortcutDef } from './shortcutTypes';

/**
 * Function Ribbon Shortcuts (F1–F12) — Phase 7C Update (F3.2):
 *   - F1 opens context-aware Help Center (`open_help_center`) for the active screen.
 *   - Ctrl+/ opens the searchable Keyboard Shortcuts cheat-sheet (`show_shortcuts`).
 *   - Zero user-visible legacy brand references.
 */
export const RIBBON_SHORTCUTS: ShortcutDef[] = [
  {
    id: 'f1_help',
    action: 'open_help_center',
    keyCombo: 'F1',
    label: 'Help Center',
    description: 'Open context-aware Help Center for the current screen',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F1',
    allowInInputs: true
  },
  {
    id: 'ctrl_slash_help',
    action: 'show_shortcuts',
    keyCombo: 'Ctrl+/',
    label: 'Keyboard Shortcuts',
    description: 'Open searchable keyboard shortcuts cheat-sheet',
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
    id: 'ctrl_f2_period',
    action: 'change_period',
    keyCombo: 'Ctrl+F2',
    label: 'Period',
    description: 'Change the reporting period (From and To dates)',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F2',
    ctrlKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_f2_period',
    action: 'change_period',
    keyCombo: 'Alt+F2',
    label: 'Period (Alt)',
    description: 'Change the reporting period (alternate quick shortcut)',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F2',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'f3_company',
    action: 'select_company',
    keyCombo: 'F3',
    label: 'Select Company',
    description: 'Select or switch company file',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F3',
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
    id: 'alt_f5_debit_note',
    action: 'open_debit_note',
    keyCombo: 'Alt+F5',
    label: 'Debit Note',
    description: 'Purchase return or debit note to supplier',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F5',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_f6_credit_note',
    action: 'open_credit_note',
    keyCombo: 'Alt+F6',
    label: 'Credit Note',
    description: 'Sales return or credit note to customer',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F6',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'f11_features',
    action: 'open_features',
    keyCombo: 'F11',
    label: 'Features (F11)',
    description: 'Company features, modules, and statutory setup',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F11',
    allowInInputs: true
  },
  {
    id: 'f12_configure',
    action: 'configure',
    keyCombo: 'F12',
    label: 'Configure',
    description: 'Configuration, display options, and features setup',
    category: 'FunctionRibbon',
    scope: 'global',
    key: 'F12',
    allowInInputs: true
  }
];
