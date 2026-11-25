import { ShortcutDef } from './shortcutTypes';
import { GATEWAY_SHORTCUTS } from './gatewayShortcuts';
import { RIBBON_SHORTCUTS } from './ribbonShortcuts';
import { ONBOARDING_SHORTCUTS } from './onboardingShortcuts';
import { DIALOG_SHORTCUTS } from './dialogShortcuts';

export * from './shortcutTypes';
export * from './gatewayShortcuts';
export * from './ribbonShortcuts';
export * from './onboardingShortcuts';
export * from './dialogShortcuts';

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

  // Function Ribbon Keys (F1 to F12)
  ...RIBBON_SHORTCUTS,

  // Voucher Shortcuts (Scope: voucher)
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
    id: 'ctrl_h_mode',
    action: 'toggle_voucher_mode',
    keyCombo: 'Ctrl+H',
    label: 'Toggle Mode',
    description: 'Switch between Guided Mode and Classic Mode',
    category: 'Voucher',
    scope: 'global',
    key: 'h',
    ctrlKey: true,
    allowInInputs: true
  },
  {
    id: 'open_tools',
    action: 'open_tools',
    keyCombo: 'Alt+T',
    label: 'Tools Menu',
    description: 'Open the Tools menu: backup, company, users, settings and help',
    category: 'Global',
    scope: 'global',
    key: 't',
    altKey: true,
    allowInInputs: true,
    allowInModalOpen: true
  },
  {
    id: 'backup_now',
    action: 'open_backup',
    keyCombo: 'Ctrl+B',
    label: 'Backup and Restore',
    description: 'Open Backup and Restore to save or restore a .lekhabak file',
    category: 'Global',
    scope: 'global',
    key: 'b',
    ctrlKey: true,
    allowInInputs: true
  },
  {
    id: 'ledger_show_all',
    action: 'ledger_show_all',
    keyCombo: 'Alt+F',
    label: 'Show All Ledgers',
    description: 'Show every ledger once in a ledger field, even those the voucher rules hide',
    category: 'Voucher',
    scope: 'voucher',
    key: 'f',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_2_duplicate',
    action: 'duplicate_voucher',
    keyCombo: 'Alt+2',
    label: 'Duplicate Voucher',
    description: 'Duplicate current voucher into a new transaction',
    category: 'Voucher',
    scope: 'voucher',
    key: '2',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_x_cancel',
    action: 'cancel_voucher',
    keyCombo: 'Alt+X',
    label: 'Cancel Voucher',
    description: 'Soft-delete and void current voucher with audit trail',
    category: 'Voucher',
    scope: 'voucher',
    key: 'x',
    altKey: true,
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
    id: 'alt_p_print',
    action: 'print_doc',
    keyCombo: 'Alt+P',
    label: 'Print',
    description: 'Print active invoice, receipt, or report',
    category: 'Global',
    scope: 'global',
    key: 'p',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'alt_e_export',
    action: 'export_doc',
    keyCombo: 'Alt+E',
    label: 'Export',
    description: 'Export active report or transactions to CSV',
    category: 'Global',
    scope: 'global',
    key: 'e',
    altKey: true,
    allowInInputs: true
  },
  {
    id: 'ctrl_q_quit',
    action: 'quit_app',
    keyCombo: 'Ctrl+Q',
    label: 'Quit',
    description: 'Exit LekhaPro safely with confirmation prompt',
    category: 'Global',
    scope: 'global',
    key: 'q',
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
    id: 'lock_app',
    action: 'lock_screen',
    keyCombo: 'Ctrl+L',
    label: 'Lock Screen',
    description: 'Lock the app; the password is needed to open it again',
    category: 'Global',
    scope: 'global',
    key: 'l',
    ctrlKey: true,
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

  // Report shortcuts
  {
    id: 'report_search_focus',
    action: 'focus_report_search',
    keyCombo: 'Ctrl+F',
    label: 'Search Report',
    description: 'Focus the search box of the open report',
    category: 'Report',
    scope: 'report',
    key: 'f',
    ctrlKey: true,
    allowInInputs: true,
    allowInModalOpen: true
  },

  // Gateway Letter Hotkeys
  ...GATEWAY_SHORTCUTS,

  // Welcome screen (only mounted when no company is open)
  ...ONBOARDING_SHORTCUTS,

  // Dialog-owned keys (Esc, Ctrl+Enter, F12 detail toggle)
  ...DIALOG_SHORTCUTS
];
