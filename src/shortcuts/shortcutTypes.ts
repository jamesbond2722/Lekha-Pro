export type ShortcutScope = 'global' | 'gateway' | 'list' | 'voucher' | 'report' | 'welcome' | 'dialog';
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
  metaKey?: boolean;
  /** Allowed while the user is typing in a text field (Ctrl/Alt commands only, in practice). */
  allowInInputs?: boolean;
  /** Allowed while a dialog is open (Esc, function keys and Ctrl/Alt commands). */
  allowInModalOpen?: boolean;
  /**
   * Id of a global shortcut this screen-scope key deliberately replaces while the screen is
   * active (for example F4 is Contra everywhere but Group view inside a report). Without this
   * declaration the same key in two overlapping scopes is reported as a clash.
   */
  overrides?: string;
}
