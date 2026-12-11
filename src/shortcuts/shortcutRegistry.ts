import { SHORTCUT_DEFINITIONS, ShortcutScope, matchesShortcut } from './shortcutMap';
import { canRunShortcut, hasOpenModal, topModal } from './typingGuard';
import { dispatchTopModalKeyDown } from './modalStack';

export interface ShortcutRegistryEntry {
  id: number;
  getScope: () => ShortcutScope;
  getHandlers: () => Record<string, ((e: KeyboardEvent) => void) | undefined>;
  getEnabled: () => boolean;
  getIncludeGlobal: () => boolean;
  getModalRoot: () => HTMLElement | null;
}

const SCOPE_PRIORITY: Record<ShortcutScope, number> = {
  dialog: 500,
  voucher: 300,
  report: 300,
  list: 300,
  welcome: 250,
  gateway: 200,
  global: 100
};

let nextEntryId = 1;
const entries = new Map<number, ShortcutRegistryEntry>();
let modalBridgeAttached = false;
let bubbleBridgeAttached = false;

/**
 * Capture-phase modal bridge: runs before any screen/element listener so an open
 * ModalShell owns Esc, Tab, Ctrl+Enter, and blocks background shortcuts.
 */
export function ensureModalKeyBridge(): void {
  if (modalBridgeAttached || typeof window === 'undefined') return;
  modalBridgeAttached = true;
  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (dispatchTopModalKeyDown(e)) {
        e.stopImmediatePropagation();
      }
    },
    true
  );
}

function dispatchToEntry(entry: ShortcutRegistryEntry, e: KeyboardEvent): boolean {
  if (!entry.getEnabled()) return false;
  const curScope = entry.getScope();
  const curIncludeGlobal = entry.getIncludeGlobal();
  const curModalRoot = entry.getModalRoot();
  const handlers = entry.getHandlers();

  for (const def of SHORTCUT_DEFINITIONS) {
    if (def.scope === 'welcome') {
      if (curScope !== 'welcome') continue;
    } else if (def.scope === 'gateway') {
      if (curScope !== 'gateway') continue;
    } else if (def.scope === 'global') {
      if (!curIncludeGlobal) continue;
    } else if (def.scope !== curScope) {
      continue;
    }

    if (!matchesShortcut(e, def)) continue;

    const handler = handlers[def.action] || handlers[def.id];
    if (!handler) continue;

    if (def.key === 'Escape') {
      if (curScope === 'dialog') {
        const top = topModal();
        if (top && (!curModalRoot || curModalRoot !== top)) continue;
      } else if (hasOpenModal()) {
        continue;
      }
    }

    if (
      !canRunShortcut(e, {
        allowInInputs: def.allowInInputs,
        allowInModalOpen: def.allowInModalOpen,
        ...(curScope === 'dialog'
          ? { requireTopModalMatch: true, ownerModal: curModalRoot }
          : {})
      })
    ) {
      continue;
    }

    e.preventDefault();
    e.stopPropagation();
    handler(e);
    return true;
  }

  // Tab Jump 1..9 (Ctrl+1 through Ctrl+9 — zero collision with Tally Alt+2 Duplicate)
  if (
    curIncludeGlobal &&
    e.ctrlKey &&
    !e.altKey &&
    !e.shiftKey &&
    !e.metaKey &&
    e.key >= '1' &&
    e.key <= '9'
  ) {
    const handler = handlers['tab_jump_1_9'];
    if (handler && canRunShortcut(e, { allowInInputs: true, allowInModalOpen: false })) {
      e.preventDefault();
      e.stopPropagation();
      handler(e);
      return true;
    }
  }

  return false;
}

function handleBubbleKeyDown(e: KeyboardEvent): void {
  // Respect element/control/grid handlers (SearchableSelect Esc, useGridNavigation Esc/Alt+C/Ctrl+A)
  if (e.defaultPrevented) return;

  const ordered = Array.from(entries.values()).sort((a, b) => {
    const pa = SCOPE_PRIORITY[a.getScope()] ?? 0;
    const pb = SCOPE_PRIORITY[b.getScope()] ?? 0;
    if (pb !== pa) return pb - pa;
    return b.id - a.id;
  });

  for (const entry of ordered) {
    if (dispatchToEntry(entry, e)) {
      return;
    }
  }
}

function ensureBubbleBridge(): void {
  if (bubbleBridgeAttached || typeof window === 'undefined') return;
  bubbleBridgeAttached = true;
  window.addEventListener('keydown', handleBubbleKeyDown, false);
}

export function registerShortcutEntry(
  entry: Omit<ShortcutRegistryEntry, 'id'>
): () => void {
  ensureModalKeyBridge();
  ensureBubbleBridge();
  const id = nextEntryId++;
  entries.set(id, { id, ...entry });
  return () => {
    entries.delete(id);
  };
}

export function _resetShortcutRegistryForTests(): void {
  entries.clear();
}
