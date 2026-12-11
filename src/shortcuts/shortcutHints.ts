import { SHORTCUT_DEFINITIONS } from './shortcutMap';

/** The key text for a registered shortcut id, e.g. comboFor('f8_sales') -> 'F8'. */
export function comboFor(id: string): string | undefined {
  return SHORTCUT_DEFINITIONS.find((d) => d.id === id)?.keyCombo;
}

/** Like comboFor, but always returns text. An unknown id gives '' so a screen never shows 'undefined'. */
export function keyHint(id: string): string {
  return comboFor(id) ?? '';
}
