import type { ShortcutDef } from './shortcutTypes';

/**
 * Keys for the reusable Hub screen. Up, Down and Enter inside the list, and Tab / Esc between the
 * list and the content, are handled by the list itself (like a native list box). These two keys
 * jump between the panes from anywhere inside the hub.
 */
export const HUB_SHORTCUTS: ShortcutDef[] = [
  {
    id: 'hub_focus_list',
    action: 'hub_focus_list',
    keyCombo: 'Alt+Shift+L',
    label: 'Hub: Section List',
    description: 'Move to the list of sections in a hub',
    category: 'List',
    scope: 'list',
    key: 'l',
    altKey: true,
    shiftKey: true,
    allowInInputs: true
  },
  {
    id: 'hub_focus_content',
    action: 'hub_focus_content',
    keyCombo: 'Alt+Shift+C',
    label: 'Hub: Section Content',
    description: 'Move to the screen shown in a hub',
    category: 'List',
    scope: 'list',
    key: 'c',
    altKey: true,
    shiftKey: true,
    allowInInputs: true
  }
];
