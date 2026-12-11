/**
 * Ordered priority modal stack (`normal` < `critical`).
 * Controls stacking z-index, topmost modal ownership, #root inert state,
 * and capture-phase keyboard routing without relying on JSX/DOM order.
 */

export type ModalPriority = 'normal' | 'critical';

export interface ModalStackEntry {
  id: string;
  element: HTMLElement;
  priority: ModalPriority;
  order: number;
  zIndex: number;
  onKeyDown?: (e: KeyboardEvent) => boolean | void;
}

const MODAL_ROOT_ATTR = 'data-modal-root';
const MODAL_TOP_ATTR = 'data-modal-stack-top';

let entries: ModalStackEntry[] = [];
let seq = 0;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => fn());
}

function syncDomState(): void {
  const normalList = entries.filter((e) => e.priority === 'normal').sort((a, b) => a.order - b.order);
  const criticalList = entries.filter((e) => e.priority === 'critical').sort((a, b) => a.order - b.order);
  entries = [...normalList, ...criticalList];

  normalList.forEach((entry, idx) => {
    entry.zIndex = 1000 + idx * 10;
    entry.element.style.zIndex = String(entry.zIndex);
  });
  criticalList.forEach((entry, idx) => {
    entry.zIndex = 2000 + idx * 10;
    entry.element.style.zIndex = String(entry.zIndex);
  });

  const top = entries.length > 0 ? entries[entries.length - 1] : null;
  for (const entry of entries) {
    if (entry === top) entry.element.setAttribute(MODAL_TOP_ATTR, 'true');
    else entry.element.removeAttribute(MODAL_TOP_ATTR);
  }

  if (typeof document !== 'undefined') {
    const appRoot = document.getElementById('root') as (HTMLElement & { inert?: boolean }) | null;
    if (appRoot && 'inert' in appRoot) {
      const hasExternalPortal = entries.some((e) => !appRoot.contains(e.element));
      appRoot.inert = hasExternalPortal;
    }
  }
}

export function pushModal(opts: {
  id: string;
  element: HTMLElement;
  priority?: ModalPriority;
  onKeyDown?: (e: KeyboardEvent) => boolean | void;
}): ModalStackEntry {
  opts.element.setAttribute(MODAL_ROOT_ATTR, 'true');
  entries = entries.filter((e) => e.id !== opts.id);
  const entry: ModalStackEntry = {
    id: opts.id,
    element: opts.element,
    priority: opts.priority ?? 'normal',
    order: ++seq,
    zIndex: opts.priority === 'critical' ? 2000 : 1000,
    onKeyDown: opts.onKeyDown
  };
  entries.push(entry);
  syncDomState();
  notify();
  return entry;
}

export function updateModalHandler(
  id: string,
  onKeyDown?: (e: KeyboardEvent) => boolean | void
): void {
  const found = entries.find((e) => e.id === id);
  if (found) found.onKeyDown = onKeyDown;
}

export function popModal(id: string): void {
  const removed = entries.find((e) => e.id === id);
  if (!removed) return;
  entries = entries.filter((e) => e.id !== id);
  // Strip modal markers before notify() so subscribers reading topModal() during
  // React layout-effect cleanup do not still see the unmounting portal node.
  removed.element.removeAttribute(MODAL_ROOT_ATTR);
  removed.element.removeAttribute(MODAL_TOP_ATTR);
  syncDomState();
  notify();
}

export function topModalEntry(): ModalStackEntry | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].element.isConnected) return entries[i];
  }
  return null;
}

/**
 * Returns the topmost open modal element.
 * Uses the priority-ordered modalStack first, falling back to legacy DOM
 * `[data-modal-root="true"]` elements for not-yet-migrated dialogs.
 */
export function topModal(): Element | null {
  const stacked = topModalEntry();
  if (stacked) {
    // Check if a legacy non-ModalShell dialog was mounted above a normal modal
    // Critical modals ALWAYS win over legacy non-ModalShell DOM dialogs.
    if (stacked.priority === 'critical') return stacked.element;
    if (typeof document !== 'undefined') {
      const legacyNodes = Array.from(document.querySelectorAll(`[${MODAL_ROOT_ATTR}="true"]`)).filter(
        (el) => !entries.some((e) => e.element === el)
      );
      if (legacyNodes.length > 0) {
        return legacyNodes[legacyNodes.length - 1];
      }
    }
    return stacked.element;
  }
  if (typeof document === 'undefined') return null;
  const modals = document.querySelectorAll(`[${MODAL_ROOT_ATTR}="true"]`);
  return modals.length ? modals[modals.length - 1] : null;
}

export function hasOpenModal(): boolean {
  return topModal() !== null;
}

export function isTopModal(el: Element | null | undefined): boolean {
  if (!el) return false;
  return topModal() === el;
}

export function dispatchTopModalKeyDown(e: KeyboardEvent): boolean {
  const top = topModalEntry();
  if (!top || topModal() !== top.element) return false;
  if (!top.onKeyDown) return false;
  const handled = top.onKeyDown(e);
  return Boolean(handled || e.defaultPrevented);
}

export function subscribeModalStack(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function _resetModalStackForTests(): void {
  entries = [];
  seq = 0;
  syncDomState();
  notify();
}
