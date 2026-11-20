import { ShortcutDef } from './shortcutTypes';

export const GATEWAY_SHORTCUTS: ShortcutDef[] = [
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
