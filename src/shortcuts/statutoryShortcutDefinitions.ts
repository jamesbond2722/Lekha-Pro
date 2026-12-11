/**
 * statutoryShortcutDefs.ts
 * ---------------------------------------------------------------------------
 * Batch 4 keyboard shortcuts. Antigravity imports this array into
 * `shortcutDefinitions.ts` and re-exports its contents. No collisions with
 * Batch 1 (F12), Batch 2 (Alt+T/O/A), or Batch 3 (Alt+2/I/M/E/J).
 * ---------------------------------------------------------------------------
 */
export interface BatchShortcutDef { id: string; key: string; label: string; scope: string; }

export const STATUTORY_SHORTCUT_DEFINITIONS: BatchShortcutDef[] = [
  { id: 'statutory.hsnSearch',       key: 'Alt+H', label: 'Search HSN / SAC',       scope: 'global' },
  { id: 'statutory.ratesManager',    key: 'Alt+R', label: 'Statutory rates & packs', scope: 'global' },
  { id: 'statutory.bulkHsnRemap',    key: 'Alt+B', label: 'Bulk HSN re-map',         scope: 'statutory' },
  { id: 'statutory.importPack',      key: 'Alt+P', label: 'Import statutory pack',  scope: 'statutory' },
];
