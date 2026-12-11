import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ReportColumnDef } from '../../types/reportTypes';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { useVirtualWindow } from './useVirtualWindow';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { getTabMemory, setTabMemory } from '../../shared/tabViewMemory';
import { useTranslation } from '../../i18n/LanguageContext';
import { useKeyboardListNav } from '../../shortcuts/useKeyboardListNav';
import { isListFocusedOverlay } from '../common/keyboardListHandlers';

export interface ReportGridProps {
  columns: ReportColumnDef[];
  rows: Record<string, any>[];
  totals?: Record<string, number>;
  onDrilldown?: (row: Record<string, any>) => void;
  onBack?: () => void;
  highlightText?: string;
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  onSortChange?: (column: string, direction: 'asc' | 'desc') => void;
  isLoading?: boolean;
  memoryKey?: string;
}

export const ReportGrid: React.FC<ReportGridProps> = ({
  columns,
  rows,
  totals,
  onDrilldown,
  onBack,
  highlightText = '',
  sortColumn,
  sortDirection,
  onSortChange,
  isLoading = false,
  memoryKey
}) => {
  const { tr, tm } = useTranslation();
  const [focusedIndex, setFocusedIndex] = useState<number>(() => getTabMemory(memoryKey, 'focusedIndex', 0));
  const gridRootRef = useRef<HTMLDivElement>(null);
  const rowHeight = 36;

  const visibleColumns = useMemo(() => columns.filter(c => !c.hidden), [columns]);

  const {
    containerRef,
    handleScroll,
    startIndex,
    endIndex,
    offsetY,
    totalHeight,
    scrollToRow,
    isPrinting
  } = useVirtualWindow({
    totalCount: rows.length,
    rowHeight,
    overscan: 6
  });

  // Ensure focused index stays within bounds
  useEffect(() => {
    if (focusedIndex >= rows.length && rows.length > 0) {
      setFocusedIndex(rows.length - 1);
    }
  }, [rows.length, focusedIndex]);

  // Persist and scroll to focused row when it changes
  useEffect(() => {
    setTabMemory(memoryKey, 'focusedIndex', focusedIndex);
    if (rows.length > 0) {
      scrollToRow(focusedIndex);
    }
  }, [focusedIndex, scrollToRow, rows.length, memoryKey]);

  const handleGridKeyEvent = useCallback((e: KeyboardEvent | React.KeyboardEvent) => {
    if (rows.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setFocusedIndex((p) => Math.min(rows.length - 1, p + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFocusedIndex((p) => Math.max(0, p - 1)); }
    else if (e.key === 'PageDown') { e.preventDefault(); setFocusedIndex((p) => Math.min(rows.length - 1, p + 15)); }
    else if (e.key === 'PageUp') { e.preventDefault(); setFocusedIndex((p) => Math.max(0, p - 15)); }
    else if (e.key === 'Home') { e.preventDefault(); setFocusedIndex(0); }
    else if (e.key === 'End') { e.preventDefault(); setFocusedIndex(rows.length - 1); }
    else if (e.key === 'Enter' && rows[focusedIndex] && onDrilldown) { e.preventDefault(); onDrilldown(rows[focusedIndex]); }
    else if (e.key === 'Escape' && onBack) { e.preventDefault(); onBack(); }
  }, [rows, focusedIndex, onDrilldown, onBack]);

  useKeyboardListNav((e) => {
    if (!isListFocusedOverlay(gridRootRef.current)) return;
    handleGridKeyEvent(e);
  }, { enabled: rows.length > 0 });

  const handleHeaderClick = (colKey: string) => {
    if (!onSortChange) return;
    if (sortColumn === colKey) {
      onSortChange(colKey, sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      onSortChange(colKey, 'asc');
    }
  };

  const renderCellValue = (row: Record<string, any>, col: ReportColumnDef) => {
    const val = row[col.key];
    if (val === undefined || val === null) return '-';

    if (col.type === 'money') {
      return formatPaise(Number(val) || 0);
    }
    if (col.type === 'date') {
      return formatDateToDisplay(String(val));
    }
    if (col.type === 'badge') {
      const isDr = val === 'Dr';
      return (
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${isDr ? 'bg-accent-soft text-accent' : 'bg-[var(--success-soft)] text-success'}`}>
          {String(val)}
        </span>
      );
    }
    if (col.type === 'qty') {
      const qty = Number(val) / 1000;
      return isNaN(qty) ? '0' : qty.toLocaleString('en-IN', { maximumFractionDigits: 3 });
    }

    const isMasterCol = /^(particulars|ledgerName|partyName|groupName|itemName|name|ledger_name|party_name|group_name)$/i.test(col.key);
    const str = isMasterCol ? tm(String(val)) : col.key === 'voucherType' ? tr(String(val)) : String(val);
    if (highlightText && highlightText.trim()) {
      const q = highlightText.trim().toLowerCase();
      const idx = str.toLowerCase().indexOf(q);
      if (idx !== -1) {
        return (
          <>
            {str.slice(0, idx)}
            <mark className="bg-accent text-accent-fg px-0.5 rounded">{str.slice(idx, idx + q.length)}</mark>
            {str.slice(idx + q.length)}
          </>
        );
      }
    }
    return str;
  };

  const visibleRows = rows.slice(startIndex, endIndex);

  return (
    <div
      ref={gridRootRef}
      data-keyboard-list="true"
      role="grid"
      tabIndex={0}
      onMouseDownCapture={() => gridRootRef.current?.focus({ preventScroll: true })}
      className="flex-1 flex flex-col bg-surface text-fg outline-none select-none overflow-hidden print:overflow-visible border border-line rounded-xl shadow-sm"
    >
      {/* Sticky Table Header */}
      <div className="flex bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary sticky top-0 z-10">
        {visibleColumns.map(col => {
          const isSorted = sortColumn === col.key;
          const alignClass = col.align === 'right' ? 'text-right justify-end' : col.align === 'center' ? 'text-center justify-center' : 'text-left justify-start';
          return (
            <div
              key={col.key}
              style={{ width: col.width ? `${col.width}px` : 'auto', flex: col.width ? undefined : 1 }}
              onClick={() => handleHeaderClick(col.key)}
              className={`p-2.5 flex items-center gap-1 cursor-pointer hover:bg-app transition-colors ${alignClass}`}
            >
              <span className="truncate">{tr(col.label)}</span>
              {isSorted ? (
                sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-accent" /> : <ArrowDown className="w-3.5 h-3.5 text-accent" />
              ) : (
                <ArrowUpDown className="w-3 h-3 text-fg-muted opacity-50" />
              )}
            </div>
          );
        })}
      </div>

      {/* Virtual Scroll Area */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto relative font-mono text-sm"
      >
        {isLoading ? (
          <div className="flex items-center justify-center h-48 text-fg-muted">
            {tr('Loading report data...')}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-fg-muted">
            {tr('No records found for this period.')}
          </div>
        ) : (
          <div style={isPrinting ? undefined : { height: `${totalHeight}px`, position: 'relative' }}>
            <div
              style={
                isPrinting
                  ? undefined
                  : {
                      transform: `translateY(${offsetY}px)`,
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0
                    }
              }
            >
              {visibleRows.map((row, relativeIdx) => {
                const actualIndex = startIndex + relativeIdx;
                const isFocused = actualIndex === focusedIndex;
                return (
                  <div
                    key={row.id || actualIndex}
                    data-row-index={actualIndex}
                    onClick={() => {
                      setFocusedIndex(actualIndex);
                      if (onDrilldown) onDrilldown(row);
                    }}
                    onDoubleClick={() => onDrilldown && onDrilldown(row)}
                    style={{ height: `${rowHeight}px` }}
                    className={`flex items-center border-b border-line/40 cursor-pointer transition-colors ${
                      isFocused
                        ? 'bg-surface text-accent font-semibold'
                        : actualIndex % 2 === 0
                        ? 'bg-app hover:bg-surface'
                        : 'bg-app hover:bg-surface'
                    }`}
                  >
                    {visibleColumns.map(col => {
                      const alignClass = col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                      return (
                        <div
                          key={col.key}
                          style={{ width: col.width ? `${col.width}px` : 'auto', flex: col.width ? undefined : 1 }}
                          className={`px-2.5 truncate ${alignClass}`}
                        >
                          {renderCellValue(row, col)}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Totals Row */}
      {totals && Object.keys(totals).length > 0 && (
        <div className="flex bg-app border-t-2 border-line text-xs font-bold text-accent sticky bottom-0 z-10 font-mono">
          {visibleColumns.map(col => {
            const alignClass = col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
            const hasTotal = col.total && totals[col.key] !== undefined;
            return (
              <div
                key={col.key}
                style={{ width: col.width ? `${col.width}px` : 'auto', flex: col.width ? undefined : 1 }}
                className={`p-2.5 truncate ${alignClass}`}
              >
                {hasTotal
                  ? col.type === 'money'
                    ? formatPaise(totals[col.key])
                    : totals[col.key].toLocaleString('en-IN')
                  : col.key === visibleColumns[0]?.key
                  ? tr('Total').toUpperCase()
                  : ''}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
