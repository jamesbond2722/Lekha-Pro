/**
 * gstr2bShortcutDefs.ts
 * ---------------------------------------------------------------------------
 * Batch 3 keyboard shortcuts. Antigravity imports this array into
 * `shortcutDefinitions.ts` and re-exports its contents.
 * ---------------------------------------------------------------------------
 */
export interface BatchShortcutDef { id: string; key: string; label: string; scope: string; }

export const GSTR2B_SHORTCUT_DEFINITIONS: BatchShortcutDef[] = [
  { id: 'gst.gstr2bReconcile', key: 'Alt+2', label: 'GSTR-2B reconcile', scope: 'gstHub' },
  { id: 'gst.itcReversal',     key: 'Alt+I', label: 'ITC reversal',     scope: 'gstHub' },
  { id: 'gst.gstr2bRunMatch',  key: 'Alt+M', label: 'Run 2B match',     scope: 'gstHub' },
  { id: 'gst.gstr2bExport',    key: 'Alt+E', label: 'Export 2B CSV',    scope: 'gstHub' },
  { id: 'gst.itcPostJournal',  key: 'Alt+J', label: 'Post ITC journal', scope: 'gstHub' },
];
