import { useMemo, useState } from 'react';
import { useShortcut } from '../shortcuts/useShortcut';

export function useHiddenRegisterRows<T extends { id: string }>(
  rows: T[],
  selectedIndex: number
) {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const visibleRows = useMemo(
    () => (hiddenIds.size === 0 ? rows : rows.filter((r) => !hiddenIds.has(r.id))),
    [rows, hiddenIds]
  );

  const removeSelected = () => {
    const row = visibleRows[selectedIndex];
    if (!row) return;
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.add(row.id);
      return next;
    });
  };

  const restoreAll = () => setHiddenIds(new Set());

  useShortcut({
    scope: 'report',
    handlers: {
      remove_report_line: removeSelected,
      restore_report_lines: restoreAll
    }
  });

  return {
    visibleRows,
    hiddenCount: hiddenIds.size,
    removeSelected,
    restoreAll
  };
}
