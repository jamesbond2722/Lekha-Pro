import { useMemo } from 'react';
import { useShortcut } from '../shortcuts/useShortcut';

export interface ReportShortcutsOptions {
  enabled?: boolean;
  onFocusSearch?: () => void;
  onToggleDetailed?: () => void;
  onOpenMultiFilter?: () => void;
  onDuplicateVoucher?: () => void;
  onCancelVoucher?: () => void;
  onRemoveLine?: () => void;
  onRestoreLines?: () => void;
  onAddVoucher?: () => void;
}

/**
 * Shared report-scope shortcut hook so every report/register wires
 * Ctrl+F, Alt+F1, Alt+F12, Alt+2, Alt+X, Alt+R, and Alt+U identically.
 */
export function useReportShortcuts({
  enabled = true,
  onFocusSearch,
  onToggleDetailed,
  onOpenMultiFilter,
  onDuplicateVoucher,
  onCancelVoucher,
  onRemoveLine,
  onRestoreLines,
  onAddVoucher
}: ReportShortcutsOptions): void {
  const handlers = useMemo(() => {
    const map: Record<string, ((e: KeyboardEvent) => void) | undefined> = {};
    if (onFocusSearch) map.focus_report_search = () => onFocusSearch();
    if (onToggleDetailed) map.toggle_report_detailed = () => onToggleDetailed();
    if (onOpenMultiFilter) map.open_report_multi_filter = () => onOpenMultiFilter();
    if (onDuplicateVoucher) map.duplicate_voucher = () => onDuplicateVoucher();
    if (onCancelVoucher) map.cancel_voucher = () => onCancelVoucher();
    if (onRemoveLine) map.remove_report_line = () => onRemoveLine();
    if (onRestoreLines) map.restore_report_lines = () => onRestoreLines();
    if (onAddVoucher) map.add_voucher_from_report = () => onAddVoucher();
    return map;
  }, [
    onFocusSearch,
    onToggleDetailed,
    onOpenMultiFilter,
    onDuplicateVoucher,
    onCancelVoucher,
    onRemoveLine,
    onRestoreLines,
    onAddVoucher
  ]);

  useShortcut({
    scope: 'report',
    includeGlobal: false,
    enabled,
    handlers
  });
}
