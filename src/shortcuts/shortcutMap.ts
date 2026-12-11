/**
 * Single public shortcut registry entry point (`AGENTS.md` rule 17).
 * All screens, menus, and tests must import shortcuts from `shortcutMap.ts`.
 */
import {
  SHORTCUT_DEFINITIONS,
  ShortcutCategory,
  ShortcutDef,
  ShortcutScope
} from './shortcutDefinitions';

export * from './shortcutDefinitions';

export interface KeyComboEvent {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
}

const SHIFTED_PUNCTUATION_KEYS = new Set([
  '?', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '{', '}', '|', ':', '"', '<', '>', '~'
]);

const GLOBAL_OVERLAPPING_SCOPES = new Set<ShortcutScope>(['voucher', 'report', 'list', 'gateway']);

export const getShortcutsByCategory = (category: ShortcutCategory): ShortcutDef[] => {
  return SHORTCUT_DEFINITIONS.filter((s) => s.category === category);
};

export const getShortcutsByScope = (scope: ShortcutScope): ShortcutDef[] => {
  return SHORTCUT_DEFINITIONS.filter((s) => s.scope === scope || s.scope === 'global');
};

/**
 * Matches an incoming KeyboardEvent or KeyComboEvent against a ShortcutDef.
 * - Rejects metaKey unless explicitly requested on the definition.
 * - Strictly enforces shiftKey (while permitting inherent shifted punctuation like `?`).
 */
export const matchesShortcut = (e: KeyComboEvent, s: ShortcutDef): boolean => {
  const reqCtrl = !!s.ctrlKey;
  const reqAlt = !!s.altKey;
  const reqMeta = !!s.metaKey;

  if (!!e.metaKey !== reqMeta) return false;
  if (!!e.ctrlKey !== reqCtrl) return false;
  if (!!e.altKey !== reqAlt) return false;

  const eventKey = e.key.toLowerCase();
  const defKey = s.key.toLowerCase();
  if (eventKey !== defKey) return false;

  if (s.shiftKey !== undefined) {
    if (!!e.shiftKey !== !!s.shiftKey) return false;
  } else if (!SHIFTED_PUNCTUATION_KEYS.has(s.key)) {
    if (e.shiftKey) return false;
  }

  return true;
};

function shortcutSignature(s: ShortcutDef): string {
  return `${s.metaKey ? 'Meta+' : ''}${s.ctrlKey ? 'Ctrl+' : ''}${s.altKey ? 'Alt+' : ''}${s.shiftKey ? 'Shift+' : ''}${s.key.toLowerCase()}`;
}

/**
 * Detects conflicts among shortcuts in the same scope OR overlapping with `global`.
 * Returns array of conflict warning messages.
 */
export const detectShortcutConflicts = (shortcuts: ShortcutDef[] = SHORTCUT_DEFINITIONS): string[] => {
  const conflicts: string[] = [];
  const seen = new Map<string, ShortcutDef>();
  const globalBySig = new Map<string, ShortcutDef>();

  for (const s of shortcuts) {
    const signature = shortcutSignature(s);
    const keyWithScope = `${s.scope}:${signature}`;

    if (seen.has(keyWithScope)) {
      const prev = seen.get(keyWithScope)!;
      conflicts.push(
        `Shortcut conflict: "${s.id}" conflicts with "${prev.id}" on [${s.keyCombo}] in scope "${s.scope}"`
      );
    } else {
      seen.set(keyWithScope, s);
      if (s.scope === 'global') {
        globalBySig.set(signature, s);
      }
    }
  }

  for (const s of shortcuts) {
    if (!GLOBAL_OVERLAPPING_SCOPES.has(s.scope)) continue;
    const signature = shortcutSignature(s);
    const globalDef = globalBySig.get(signature);
    if (globalDef && s.overrides === globalDef.id) continue;
    if (globalDef) {
      conflicts.push(
        `Cross-scope shortcut conflict: "${s.id}" (${s.scope}) overlaps global "${globalDef.id}" on [${s.keyCombo}]`
      );
    }
  }

  for (const s of shortcuts) {
    if (!s.overrides) continue;
    const target = globalBySig.get(shortcutSignature(s));
    if (!target || target.id !== s.overrides) {
      conflicts.push(
        `Invalid override: \"${s.id}\" says it replaces \"${s.overrides}\" but that is not the global shortcut on [${s.keyCombo}]`
      );
    }
  }

  return conflicts;
};

// Check for conflicts on module initialization
const activeConflicts = detectShortcutConflicts();
if (activeConflicts.length > 0) {
  activeConflicts.forEach((msg) => console.warn(`[LekhaPro Shortcuts] ${msg}`));
}
