import { useCallback, useEffect, useState } from 'react';
import { useShortcut } from '../shortcuts/useShortcut';
import { getTabMemory, setTabMemory } from '../shared/tabViewMemory';

/**
 * React state backed by per-tab ephemeral memory so switching tabs or drilling
 * down and returning via Esc preserves filters, view mode, and cursor row.
 */
export function useTabState<T>(
  tabId: string | undefined,
  key: string,
  fallback: T
): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => getTabMemory<T>(tabId, key, fallback));

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        setTabMemory(tabId, key, resolved);
        return resolved;
      });
    },
    [tabId, key]
  );

  return [value, update];
}

export function useEscapeUnwind(active: boolean, onUnwind: () => void): void {
  useEffect(() => {
    if (!active) return;
    const handler = (e: Event) => {
      e.preventDefault();
      onUnwind();
    };
    window.addEventListener('lekhapro_escape_unwind', handler);
    return () => window.removeEventListener('lekhapro_escape_unwind', handler);
  }, [active, onUnwind]);
}

export function useReportEvents(opts: {
  onToggleDetailed?: () => void;
  onChangeView?: () => void;
  onOpenMultiFilter?: () => void;
  onGroupMode?: () => void;
  onLedgerMode?: () => void;
  onMonthlyMode?: () => void;
  onShowProfit?: () => void;
}): void {
  // Keys come from the shortcut registry; only modes this report handles take the key.
  const keyHandlers: Record<string, (() => void) | undefined> = {};
  if (opts.onGroupMode) keyHandlers.report_group_mode = opts.onGroupMode;
  if (opts.onLedgerMode) keyHandlers.report_ledger_mode = opts.onLedgerMode;
  if (opts.onMonthlyMode) keyHandlers.report_monthly_mode = opts.onMonthlyMode;
  if (opts.onShowProfit) keyHandlers.report_show_profit = opts.onShowProfit;
  if (opts.onToggleDetailed) keyHandlers.report_detailed_alt = opts.onToggleDetailed;
  useShortcut({ scope: 'report', includeGlobal: false, handlers: keyHandlers });

  useEffect(() => {
    const onDet = () => opts.onToggleDetailed?.();
    const onView = () => opts.onChangeView?.();
    const onFilt = () => opts.onOpenMultiFilter?.();
    const onGrp = () => opts.onGroupMode?.();
    const onLed = () => opts.onLedgerMode?.();
    const onMon = () => opts.onMonthlyMode?.();
    window.addEventListener('lekhapro_report_detailed', onDet);
    window.addEventListener('lekhapro_report_change_view', onView);
    window.addEventListener('lekhapro_report_multi_filter', onFilt);
    window.addEventListener('lekhapro_report_group_mode', onGrp);
    window.addEventListener('lekhapro_report_ledger_mode', onLed);
    window.addEventListener('lekhapro_report_monthly_mode', onMon);
    return () => {
      window.removeEventListener('lekhapro_report_detailed', onDet);
      window.removeEventListener('lekhapro_report_change_view', onView);
      window.removeEventListener('lekhapro_report_multi_filter', onFilt);
      window.removeEventListener('lekhapro_report_group_mode', onGrp);
      window.removeEventListener('lekhapro_report_ledger_mode', onLed);
      window.removeEventListener('lekhapro_report_monthly_mode', onMon);
    };
  }, [opts.onToggleDetailed, opts.onChangeView, opts.onOpenMultiFilter, opts.onGroupMode, opts.onLedgerMode, opts.onMonthlyMode]);
}
