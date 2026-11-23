import { ShortcutDef } from './shortcutTypes';

/**
 * Keys owned by an open dialog. Registered by the dialog itself with
 * `scope: 'dialog'`, so a dialog's Esc / Ctrl+Enter never competes with the
 * screen behind it.
 */
export const DIALOG_SHORTCUTS: ShortcutDef[] = [
  {
    id: 'dialog_dismiss',
    action: 'dialog_dismiss',
    keyCombo: 'Esc',
    label: 'Close Dialog',
    description: 'Close or step back out of the open dialog',
    category: 'Global',
    scope: 'dialog',
    key: 'Escape',
    allowInInputs: true,
    allowInModalOpen: true
  },
  {
    id: 'dialog_confirm',
    action: 'dialog_confirm',
    keyCombo: 'Ctrl+Enter',
    label: 'Confirm Dialog',
    description: 'Confirm the open dialog from anywhere inside it',
    category: 'Global',
    scope: 'dialog',
    key: 'Enter',
    ctrlKey: true,
    allowInInputs: true,
    allowInModalOpen: true
  },
  {
    id: 'dialog_toggle_detail',
    action: 'dialog_toggle_detail',
    keyCombo: 'F12',
    label: 'Toggle Detail',
    description: 'Toggle detail rows inside the open dialog',
    category: 'Global',
    scope: 'dialog',
    key: 'F12',
    allowInInputs: true,
    allowInModalOpen: true
  }
];
