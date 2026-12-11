/**
 * src/shortcuts/focusZoneRegistry.ts
 * ---------------------------------------------------------------------------
 * Phase 2B Keyboard Architecture (K3 / K4):
 *   - Defines deterministic Focus Zones across the workspace shell (`sidebar`,
 *     `period-bar`, `quick-actions`, `summary-cards`, `activity-lists`, `main-table`).
 *   - Supports 2D spatial/linear arrow movement within a zone and seamless
 *     cross-zone transitions when pressing Left/Right/Up/Down at zone edges.
 *   - Remembers last focused item per zone per tab in memory (`tabViewMemory.ts`).
 * ---------------------------------------------------------------------------
 */

import { getTabMemory, setTabMemory } from '../shared/tabViewMemory';

export type FocusZoneId =
  | 'sidebar'
  | 'period-bar'
  | 'quick-actions'
  | 'summary-cards'
  | 'activity-lists'
  | 'main-table';

export const HOME_ZONE_ORDER: FocusZoneId[] = [
  'sidebar',
  'period-bar',
  'quick-actions',
  'summary-cards',
  'activity-lists',
];

export interface FocusCandidate {
  element: HTMLElement;
  zoneId: FocusZoneId;
  indexInZone: number;
}

const FOCUS_ITEM_SELECTOR = '[data-focus-item="true"], [data-dash-focusable="true"]';

export function collectZoneItems(root: ParentNode, zoneId: FocusZoneId): HTMLElement[] {
  const zoneEl = root.querySelector<HTMLElement>(`[data-focus-zone="${zoneId}"]`);
  if (!zoneEl) return [];
  return Array.from(zoneEl.querySelectorAll<HTMLElement>(FOCUS_ITEM_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  );
}

export function collectAllHomeFocusables(root: ParentNode): FocusCandidate[] {
  const out: FocusCandidate[] = [];
  for (const zoneId of HOME_ZONE_ORDER) {
    const items = collectZoneItems(root, zoneId);
    items.forEach((element, indexInZone) => {
      out.push({ element, zoneId, indexInZone });
    });
  }
  return out;
}

export function rememberZoneFocus(tabId: string | undefined, zoneId: FocusZoneId, index: number): void {
  setTabMemory(tabId, `focusZone:${zoneId}`, Math.max(0, index));
  setTabMemory(tabId, 'lastFocusZone', zoneId);
}

export function getRememberedZoneIndex(tabId: string | undefined, zoneId: FocusZoneId): number {
  return getTabMemory<number>(tabId, `focusZone:${zoneId}`, 0);
}

export function focusZoneAt(
  root: ParentNode,
  zoneId: FocusZoneId,
  preferredIndex?: number,
  tabId?: string,
): boolean {
  const items = collectZoneItems(root, zoneId);
  if (items.length === 0) return false;
  const targetIdx = Math.max(
    0,
    Math.min(preferredIndex ?? getRememberedZoneIndex(tabId, zoneId), items.length - 1),
  );
  const el = items[targetIdx];
  el.focus({ preventScroll: false });
  rememberZoneFocus(tabId, zoneId, targetIdx);
  return true;
}

export function resolveNextHomeCandidate(
  candidates: FocusCandidate[],
  activeEl: HTMLElement | null,
  key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
  tabId?: string,
): FocusCandidate | null {
  if (candidates.length === 0) return null;
  const currentIdx = activeEl
    ? candidates.findIndex((c) => c.element === activeEl || c.element.contains(activeEl))
    : -1;

  if (currentIdx === -1) {
    const preferred = candidates.find((c) => c.zoneId !== 'sidebar') || candidates[0];
    return preferred;
  }

  const current = candidates[currentIdx];

  if (key === 'ArrowLeft' && current.indexInZone === 0 && current.zoneId !== 'sidebar') {
    const sidebarItems = candidates.filter((c) => c.zoneId === 'sidebar');
    if (sidebarItems.length > 0) {
      const savedIdx = Math.min(getRememberedZoneIndex(tabId, 'sidebar'), sidebarItems.length - 1);
      return sidebarItems[Math.max(0, savedIdx)];
    }
  }

  if (key === 'ArrowRight' && current.zoneId === 'sidebar') {
    const mainItems = candidates.filter((c) => c.zoneId !== 'sidebar');
    if (mainItems.length > 0) {
      const targetZone = getTabMemory<FocusZoneId>(tabId, 'lastMainHomeZone', 'quick-actions');
      const zoneMatch = mainItems.filter((c) => c.zoneId === targetZone);
      const pool = zoneMatch.length > 0 ? zoneMatch : mainItems;
      const savedIdx = Math.min(getRememberedZoneIndex(tabId, pool[0].zoneId), pool.length - 1);
      return pool[Math.max(0, savedIdx)];
    }
  }

  if (current.zoneId === 'sidebar') {
    const sidebarItems = candidates.filter((c) => c.zoneId === 'sidebar');
    const localIdx = sidebarItems.findIndex((c) => c.element === current.element);
    if (key === 'ArrowDown') {
      return sidebarItems[(localIdx + 1) % sidebarItems.length];
    }
    if (key === 'ArrowUp') {
      return sidebarItems[(localIdx - 1 + sidebarItems.length) % sidebarItems.length];
    }
  }

  const mainItems = candidates.filter((c) => c.zoneId !== 'sidebar');
  const mainIdx = mainItems.findIndex((c) => c.element === current.element);
  if (mainIdx === -1) return candidates[0];

  const delta = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  const nextMainIdx = (mainIdx + delta + mainItems.length) % mainItems.length;
  const chosen = mainItems[nextMainIdx];
  setTabMemory(tabId, 'lastMainHomeZone', chosen.zoneId);
  return chosen;
}
