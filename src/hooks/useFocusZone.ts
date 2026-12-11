import { useCallback, type RefObject } from 'react';
import {
  focusZoneAt,
  rememberZoneFocus,
  type FocusZoneId,
} from '../shortcuts/focusZoneRegistry';

export interface UseFocusZoneOptions {
  zoneId: FocusZoneId;
  tabId?: string;
  containerRef?: RefObject<HTMLElement | null>;
}

/**
 * Phase 2B Hook (K3 / K4):
 * Attaches a semantic focus zone to a container and records which item was
 * last focused so returning to the zone or tab restores exact cursor position.
 */
export function useFocusZone({ zoneId, tabId, containerRef }: UseFocusZoneOptions) {
  const onFocusCapture = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const root = containerRef?.current ?? e.currentTarget;
      const items = Array.from(
        root.querySelectorAll<HTMLElement>('[data-focus-item="true"], [data-dash-focusable="true"]'),
      );
      const idx = items.findIndex((el) => el === target || el.contains(target));
      if (idx >= 0) {
        rememberZoneFocus(tabId, zoneId, idx);
      }
    },
    [zoneId, tabId, containerRef],
  );

  const focusThisZone = useCallback(
    (index?: number) => {
      const root = containerRef?.current ?? (typeof document !== 'undefined' ? document : null);
      if (!root) return false;
      return focusZoneAt(root, zoneId, index, tabId);
    },
    [zoneId, tabId, containerRef],
  );

  return {
    zoneProps: {
      'data-focus-zone': zoneId,
      onFocusCapture,
    },
    focusThisZone,
  };
}
