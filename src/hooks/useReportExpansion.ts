import { useCallback, useEffect, useRef, useState } from 'react';
import { getTabMemory, setTabMemory } from '../shared/tabViewMemory';

/**
 * Shared expand/collapse hook for all tree-based reports and master hierarchies.
 * Automatically clears manual row expansions whenever `isDetailed` is toggled
 * (via toolbar click, F5/Alt+F1, FunctionStrip, or F12) while preserving tab memory
 * across tab switches and supporting single-row collapse from Detailed mode.
 */
export function useReportExpansion(
  tabId: string | undefined,
  memoryKey: string,
  isDetailed: boolean,
  defaultKeys: string[] = []
) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(
    () => new Set(getTabMemory<string[]>(tabId, memoryKey, defaultKeys))
  );
  const prevDetailedRef = useRef(isDetailed);
  const skipNextResetRef = useRef(false);

  useEffect(() => {
    if (prevDetailedRef.current === isDetailed) return;
    prevDetailedRef.current = isDetailed;
    if (skipNextResetRef.current) {
      skipNextResetRef.current = false;
      return;
    }
    setExpandedKeys(new Set());
    setTabMemory(tabId, memoryKey, []);
  }, [isDetailed, tabId, memoryKey]);

  const toggleKey = useCallback(
    (key: string) => {
      setExpandedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        setTabMemory(tabId, memoryKey, Array.from(next));
        return next;
      });
    },
    [tabId, memoryKey]
  );

  const collapseOneFromDetailed = useCallback(
    (remainingKeys: string[], onExitDetailed: () => void) => {
      skipNextResetRef.current = true;
      const next = new Set(remainingKeys);
      setExpandedKeys(next);
      setTabMemory(tabId, memoryKey, Array.from(next));
      onExitDetailed();
    },
    [tabId, memoryKey]
  );

  const resetExpansion = useCallback(() => {
    setExpandedKeys(new Set());
    setTabMemory(tabId, memoryKey, []);
  }, [tabId, memoryKey]);

  return { expandedKeys, setExpandedKeys, toggleKey, collapseOneFromDetailed, resetExpansion };
}

export function buildExpandedRecord<T extends { id: string; children?: T[] }>(
  isDetailed: boolean,
  expandedKeys: Set<string>,
  nodes: T[]
): Record<string, boolean> {
  const rec: Record<string, boolean> = {};
  if (isDetailed) {
    const markAll = (list: T[]) => {
      for (const n of list) {
        rec[n.id] = true;
        if (n.children?.length) markAll(n.children);
      }
    };
    markAll(nodes);
  } else {
    expandedKeys.forEach((k) => {
      rec[k] = true;
    });
  }
  return rec;
}
