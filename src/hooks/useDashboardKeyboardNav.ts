import { useEffect, type RefObject } from 'react';
import {
  collectAllHomeFocusables,
  rememberZoneFocus,
  resolveNextHomeCandidate,
} from '../shortcuts/focusZoneRegistry';

/**
 * Phase 2B (K3):
 * Enables seamless 2D arrow-key navigation across the entire Home screen:
 * Sidebar navigation, Period selector, Quick Actions, Financial Summary cards,
 * and Party/Stock/Recent Activity lists—even when focus starts on document.body.
 */
export function useDashboardKeyboardNav(
  containerRef: RefObject<HTMLElement | null>,
  enabled = true,
  tabId?: string,
) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (
        e.key !== 'ArrowRight' &&
        e.key !== 'ArrowDown' &&
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowUp'
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"], [role="menu"]')) return;

      const shellRoot =
        containerRef.current?.closest('[data-workspace-shell="true"]') ?? document;
      const candidates = collectAllHomeFocusables(shellRoot);
      if (candidates.length === 0) return;

      const active = document.activeElement as HTMLElement | null;
      const next = resolveNextHomeCandidate(candidates, active, e.key, tabId);
      if (!next) return;

      e.preventDefault();
      e.stopPropagation();
      next.element.focus({ preventScroll: false });
      rememberZoneFocus(tabId, next.zoneId, next.indexInZone);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [containerRef, enabled, tabId]);
}
