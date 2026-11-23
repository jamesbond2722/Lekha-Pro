export type ShortcutScope = 'global' | 'list' | 'voucher' | 'report' | 'welcome' | 'dialog';
export type ShortcutCategory =
  | 'Tabs'
  | 'FunctionRibbon'
  | 'Global'
  | 'Gateway'
  | 'Voucher'
  | 'List'
  | 'Report'
  | 'Onboarding';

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
  /** Allowed while the user is typing in a text field (Ctrl/Alt commands only, in practice). */
  allowInInputs?: boolean;
  /** Allowed while a dialog is open (Esc, function keys and Ctrl/Alt commands). */
  allowInModalOpen?: boolean;
}
