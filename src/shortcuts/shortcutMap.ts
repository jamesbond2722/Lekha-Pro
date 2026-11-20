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
}

export const getShortcutsByCategory = (category: ShortcutCategory): ShortcutDef[] => {
  return SHORTCUT_DEFINITIONS.filter(s => s.category === category);
};

export const getShortcutsByScope = (scope: ShortcutScope): ShortcutDef[] => {
  return SHORTCUT_DEFINITIONS.filter(s => s.scope === scope || s.scope === 'global');
};

/**
 * Matches an incoming KeyboardEvent or KeyComboEvent against a ShortcutDef.
 */
export const matchesShortcut = (e: KeyComboEvent, s: ShortcutDef): boolean => {
  const reqCtrl = !!s.ctrlKey;
  const reqAlt = !!s.altKey;
  const reqShift = s.shiftKey !== undefined ? s.shiftKey : false;

  if (!!e.ctrlKey !== reqCtrl) return false;
  if (!!e.altKey !== reqAlt) return false;

  // For shift, only enforce if explicitly defined in definition
  if (s.shiftKey !== undefined && !!e.shiftKey !== reqShift) return false;

  // Match key
  const eventKey = e.key.toLowerCase();
  const defKey = s.key.toLowerCase();

  return eventKey === defKey;
};

/**
 * Detects conflicts among shortcuts in the same or overlapping scopes.
 * Returns array of conflict warning messages.
 */
export const detectShortcutConflicts = (shortcuts: ShortcutDef[] = SHORTCUT_DEFINITIONS): string[] => {
  const conflicts: string[] = [];
  const seen = new Map<string, ShortcutDef>();

  for (const s of shortcuts) {
    const signature = `${s.ctrlKey ? 'Ctrl+' : ''}${s.altKey ? 'Alt+' : ''}${s.shiftKey ? 'Shift+' : ''}${s.key.toLowerCase()}`;
    const keyWithScope = `${s.scope}:${signature}`;

    if (seen.has(keyWithScope)) {
      const prev = seen.get(keyWithScope)!;
      conflicts.push(`Shortcut conflict: "${s.id}" conflicts with "${prev.id}" on [${s.keyCombo}] in scope "${s.scope}"`);
    } else {
      seen.set(keyWithScope, s);
    }
  }

  return conflicts;
};

// Check for conflicts on module initialization
const activeConflicts = detectShortcutConflicts();
if (activeConflicts.length > 0) {
  activeConflicts.forEach(msg => console.warn(`[LekhaPro Shortcuts] ${msg}`));
}
