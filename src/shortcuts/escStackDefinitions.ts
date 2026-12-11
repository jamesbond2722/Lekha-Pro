/**
 * escStackDefinitions.ts
 * ---------------------------------------------------------------------------
 * Shortcut registrations for Batch 6 keyboard polish. These are the
 * *registrations only* — the actual key handling is in `useEscStack.ts`
 * (Turn 2A). Antigravity merges this array into `SHORTCUT_DEFINITIONS`
 * alongside the existing Batch 1–5 entries.
 *
 * Esc and Ctrl+Enter are intentionally NOT registered here as typical
 * shortcuts — they are handled by `useEscStack` and by `useInlineMasterAlter`
 * at the component level, because their behaviour depends on runtime state
 * (registry contents, dirty flag) rather than a static target.
 *
 * These entries are just the discoverable, static polish shortcuts:
 * ---------------------------------------------------------------------------
 */
export interface BatchShortcutDef { id: string; key: string; label: string; scope: string; }

export const ESC_STACK_SHORTCUT_DEFINITIONS: BatchShortcutDef[] = [
  { id: 'ui.escClose',          key: 'Escape',     label: 'Close active dropdown / modal', scope: 'global' },
  { id: 'ui.ctrlEnterAlter',    key: 'Ctrl+Enter', label: 'Alter highlighted master',      scope: 'masterPicker' },
  { id: 'ui.todayDate',         key: 't',          label: 'Insert today\'s date',          scope: 'dateField' },
  { id: 'ui.yesterdayDate',     key: 'y',          label: 'Insert yesterday\'s date',      scope: 'dateField' },
  { id: 'ui.stickyScrollToTop', key: 'Home',       label: 'Scroll table to top',           scope: 'dataTable' },
];
