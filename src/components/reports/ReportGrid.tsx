import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ReportColumnDef } from '../../types/reportTypes';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { useVirtualWindow } from './useVirtualWindow';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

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
  isLoading = false
}) => {
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const rowHeight = 36;

  const visibleColumns = useMemo(() => columns.filter(c => !c.hidden), [columns]);

  const {
    containerRef,
    handleScroll,
    startIndex,
    endIndex,
    offsetY,
    totalHeight,
    scrollToRow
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

  // Scroll to focused row when it changes
  useEffect(() => {
    if (rows.length > 0) {
      scrollToRow(focusedIndex);
    }
  }, [focusedIndex, scrollToRow, rows.length]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (rows.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev => Math.min(rows.length - 1, prev + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev => Math.max(0, prev - 1));
        break;
      case 'PageDown':
        e.preventDefault();
        setFocusedIndex(prev => Math.min(rows.length - 1, prev + 15));
        break;
      case 'PageUp':
        e.preventDefault();
        setFocusedIndex(prev => Math.max(0, prev - 15));
        break;
      case 'Home':
        e.preventDefault();
        setFocusedIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setFocusedIndex(rows.length - 1);
        break;
      case 'Enter':
        e.preventDefault();
        if (rows[focusedIndex] && onDrilldown) {
          onDrilldown(rows[focusedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        if (onBack) onBack();
        break;
      default:
        break;
    }
  }, [rows, focusedIndex, onDrilldown, onBack]);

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
        <span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${isDr ? 'bg-sky-950 text-sky-400' : 'bg-emerald-950 text-emerald-400'}`}>
          {String(val)}
        </span>
      );
    }
    if (col.type === 'qty') {
      const qty = Number(val) / 1000;
      return isNaN(qty) ? '0' : qty.toLocaleString('en-IN', { maximumFractionDigits: 3 });
    }

    const str = String(val);
    if (highlightText && highlightText.trim()) {
      const q = highlightText.trim().toLowerCase();
      const idx = str.toLowerCase().indexOf(q);
      if (idx !== -1) {
        return (
          <>
            {str.slice(0, idx)}
            <mark className="bg-amber-400 text-slate-950 px-0.5 rounded">{str.slice(idx, idx + q.length)}</mark>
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
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex-1 flex flex-col bg-[#0A192F] text-slate-100 outline-none select-none overflow-hidden border border-[#1E3A5F] rounded"
    >
      {/* Sticky Table Header */}
      <div className="flex bg-[#0F2744] border-b border-[#1E3A5F] text-xs font-semibold text-slate-300 uppercase tracking-wider sticky top-0 z-10">
        {visibleColumns.map(col => {
          const isSorted = sortColumn === col.key;
          const alignClass = col.align === 'right' ? 'text-right justify-end' : col.align === 'center' ? 'text-center justify-center' : 'text-left justify-start';
          return (
            <div
              key={col.key}
              style={{ width: col.width ? `${col.width}px` : 'auto', flex: col.width ? undefined : 1 }}
              onClick={() => handleHeaderClick(col.key)}
              className={`p-2.5 flex items-center gap-1 cursor-pointer hover:bg-[#1E3A5F]/70 transition-colors ${alignClass}`}
            >
              <span className="truncate">{col.label}</span>
              {isSorted ? (
                sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-amber-400" /> : <ArrowDown className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <ArrowUpDown className="w-3 h-3 text-slate-500 opacity-50" />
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
          <div className="flex items-center justify-center h-48 text-slate-400">
            Loading report data...
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-slate-400">
            No records found for the current period and filters.
          </div>
        ) : (
          <div style={{ height: `${totalHeight}px`, position: 'relative' }}>
            <div
              style={{
                transform: `translateY(${offsetY}px)`,
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0
              }}
            >
              {visibleRows.map((row, relativeIdx) => {
                const actualIndex = startIndex + relativeIdx;
                const isFocused = actualIndex === focusedIndex;
                return (
                  <div
                    key={row.id || actualIndex}
                    onClick={() => {
                      setFocusedIndex(actualIndex);
                    }}
                    onDoubleClick={() => onDrilldown && onDrilldown(row)}
                    style={{ height: `${rowHeight}px` }}
                    className={`flex items-center border-b border-[#1E3A5F]/40 cursor-pointer transition-colors ${
                      isFocused
                        ? 'bg-[#1E3A5F] text-amber-300 font-semibold'
                        : actualIndex % 2 === 0
                        ? 'bg-[#0A192F] hover:bg-[#112240]'
                        : 'bg-[#0D203D] hover:bg-[#112240]'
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
        <div className="flex bg-[#0F2744] border-t-2 border-[#1E3A5F] text-xs font-bold text-amber-300 sticky bottom-0 z-10 font-mono">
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
                  ? 'TOTAL'
                  : ''}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
