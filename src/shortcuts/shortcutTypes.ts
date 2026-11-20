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
