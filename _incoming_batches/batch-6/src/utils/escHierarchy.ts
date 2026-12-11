/**
 * escHierarchy.ts
 * ---------------------------------------------------------------------------
 * Pure decision function for the Esc key stack. NO React, NO DOM.
 *
 * Strict order (per spec Batch 6 Task 6D):
 *   1. Active dropdown (SearchableSelectMenu, LedgerPicker popover, HSN
 *      autosuggest list) â€” close it silently.
 *   2. Active modal (ModalShell, AlterMasterModal) â€” close it (respecting
 *      its dirty-dismiss guard, if any).
 *   3. Dirty voucher form â€” prompt "Discard unsaved voucher changes?" via a
 *      ModalShell confirmation. Never silently discard.
 *   4. Otherwise â€” NOOP.
 *
 * Getting the order wrong causes data loss: if the unsaved-changes prompt
 * fires while a dropdown is open, the accountant will discard their work
 * accidentally while closing a menu.
 * ---------------------------------------------------------------------------
 */

export type EscRegistryKind = 'dropdown' | 'modal';

export interface EscContext {
  /** True when any registered dropdown is currently open. */
  hasOpenDropdown: boolean;
  /** True when any registered modal is currently open. */
  hasOpenModal: boolean;
  /** True when the underlying voucher / form has unsaved changes. */
  isDirty: boolean;
}

export type EscAction =
  | 'CLOSE_DROPDOWN'
  | 'CLOSE_MODAL'
  | 'PROMPT_DISCARD'
  | 'NOOP';

/**
 * Resolve what Esc should do given the current registry state. Deterministic
 * â€” same inputs always yield the same action.
 */
export function resolveEscAction(ctx: EscContext): EscAction {
  if (ctx.hasOpenDropdown) return 'CLOSE_DROPDOWN';
  if (ctx.hasOpenModal) return 'CLOSE_MODAL';
  if (ctx.isDirty) return 'PROMPT_DISCARD';
  return 'NOOP';
}

// ---------------------------------------------------------------------------
// Registry primitive â€” lets components register themselves without knowing
// about each other. The hook (`useEscStack`) owns a single instance and every
// open dropdown / modal registers on mount, unregisters on unmount.
// ---------------------------------------------------------------------------
export interface EscRegistryEntry {
  id: string;
  kind: EscRegistryKind;
  /** Called when Esc reaches this entry. Return true if the entry handled it. */
  onEsc: () => boolean;
}

export class EscRegistry {
  private entries = new Map<string, EscRegistryEntry>();

  register(entry: EscRegistryEntry): void {
    this.entries.set(entry.id, entry);
  }

  unregister(id: string): void {
    this.entries.delete(id);
  }

  hasDropdown(): boolean {
    for (const e of this.entries.values()) {
      if (e.kind === 'dropdown') return true;
    }
    return false;
  }

  hasModal(): boolean {
    for (const e of this.entries.values()) {
      if (e.kind === 'modal') return true;
    }
    return false;
  }

  /** Invoke the onEsc of the topmost dropdown. Returns true when handled. */
  dismissTopDropdown(): boolean {
    // Modal precedence: dropdowns dismiss first (per resolveEscAction).
    const dropdowns = [...this.entries.values()].filter((e) => e.kind === 'dropdown');
    if (dropdowns.length === 0) return false;
    // Last registered wins (most recently opened).
    const top = dropdowns[dropdowns.length - 1];
    return top.onEsc();
  }

  /** Invoke the onEsc of the topmost modal. Returns true when handled. */
  dismissTopModal(): boolean {
    const modals = [...this.entries.values()].filter((e) => e.kind === 'modal');
    if (modals.length === 0) return false;
    const top = modals[modals.length - 1];
    return top.onEsc();
  }

  clear(): void {
    this.entries.clear();
  }
}

/**
 * Coordinate Esc using a registry. This is the single entry point the
 * `useEscStack` hook calls on every keydown.
 *
 * @returns the action that was taken (for telemetry / test assertions).
 */
export function dispatchEsc(
  registry: EscRegistry,
  isDirty: boolean,
  onPromptDiscard: () => void,
): EscAction {
  const action = resolveEscAction({
    hasOpenDropdown: registry.hasDropdown(),
    hasOpenModal: registry.hasModal(),
    isDirty,
  });
  if (action === 'CLOSE_DROPDOWN') {
    const handled = registry.dismissTopDropdown();
    if (handled) return 'CLOSE_DROPDOWN';
    // Fall through if the dropdown refused (e.g. it wasn't actually open).
    if (registry.hasModal()) {
      registry.dismissTopModal();
      return 'CLOSE_MODAL';
    }
  }
  if (action === 'CLOSE_MODAL') {
    registry.dismissTopModal();
    return 'CLOSE_MODAL';
  }
  if (action === 'PROMPT_DISCARD') {
    onPromptDiscard();
    return 'PROMPT_DISCARD';
  }
  return 'NOOP';
}
