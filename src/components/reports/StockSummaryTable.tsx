import React, { useMemo, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { ChevronDown, ChevronRight, Folder, Pencil } from 'lucide-react';
import { formatPaise, formatQty } from '../../utils/formatters';
import { KeyboardList } from '../common/KeyboardList';
import { useTranslation } from '../../i18n/LanguageContext';
import { useStickyScrollPadding } from '../../hooks/useTableFit';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { pushToast } from '../../services/notificationStore';
import type { MarkColorSlot } from '../ui/DataTable';

const SS_MARK_STYLES: Record<MarkColorSlot, string> = {
  1: 'border-l-[3px] border-l-mark-1 bg-mark-1-soft font-semibold text-fg',
  2: 'border-l-[3px] border-l-mark-2 bg-mark-2-soft font-semibold text-fg',
  3: 'border-l-[3px] border-l-mark-3 bg-mark-3-soft font-semibold text-fg',
  4: 'border-l-[3px] border-l-mark-4 bg-mark-4-soft font-semibold text-fg',
};
import { useShortcut } from '../../shortcuts/useShortcut';
import type { StockGroup } from '../../types';
import {
  buildStockSummaryTree,
  flattenStockSummaryTree,
  type StockSummaryFlatRow,
  type StockSummaryItemRow
} from '../../shared/stockSummaryTree';

export type StockSummaryTableRow = StockSummaryItemRow;

interface Props {
  rows: StockSummaryItemRow[];
  stockGroups?: StockGroup[];
  viewMode?: 'group' | 'item';
  expandedGroups?: Set<string>;
  forceExpandAll?: boolean;
  totalCount: number;
  loading: boolean;
  totalClosingValuePaise: number;
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  onToggleGroup?: (groupKey: string) => void;
  onSelectItem: (item: StockSummaryItemRow) => void;
  onAlterItem?: (itemId: string) => void;
  onBack: () => void;
  showHsn?: boolean;
  showOpening?: boolean;
  showInwards?: boolean;
  showOutwards?: boolean;
  showClosing?: boolean;
  showAvgRate?: boolean;
  showValuationMethod?: boolean;
}

export const StockSummaryTable: React.FC<Props> = ({
  rows,
  stockGroups = [],
  viewMode = 'group',
  expandedGroups = new Set(),
  forceExpandAll = false,
  totalCount,
  loading,
  totalClosingValuePaise,
  selectedIndex,
  onSelectIndex,
  onToggleGroup,
  onSelectItem,
  onAlterItem,
  onBack,
  showHsn = true,
  showOpening = true,
  showInwards = true,
  showOutwards = true,
  showClosing = true,
  showAvgRate = true,
  showValuationMethod = false
}) => {
  const { tr, tm } = useTranslation();
  const scrollRef = useStickyScrollPadding<HTMLDivElement>();


  const flatRows = useMemo<StockSummaryFlatRow[]>(() => {
    if (viewMode === 'item' || stockGroups.length === 0) {
      return rows.map((item) => ({
        kind: 'item',
        key: `itm:${item.id}`,
        parentKey: null,
        depth: 0,
        item
      }));
    }
    const { roots, ungroupedItems } = buildStockSummaryTree(rows, stockGroups);
    return flattenStockSummaryTree(roots, ungroupedItems, expandedGroups, forceExpandAll);
  }, [rows, stockGroups, viewMode, expandedGroups, forceExpandAll]);

  const stockMarking = useRowMarking(
    flatRows,
    { getKey: (r) => r.key, getDebitPaise: (r) => (r.kind === 'item' ? r.item.closingValuePaise || 0 : 0), getCreditPaise: () => 0 },
    onSelectIndex,
  );

  useShortcut({
    scope: 'report',
    enabled: Boolean(onAlterItem),
    handlers: {
      alter_selected: () => {
        const row = flatRows[selectedIndex];
        if (row?.kind === 'item') onAlterItem?.(row.item.id);
      }
    }
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-surface border border-line rounded-lg overflow-hidden shadow-sm print:overflow-visible">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto print:overflow-visible">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-app shadow-sm">
            <tr className="bg-app border-b border-line text-xs font-mono text-fg-muted uppercase">
              <th className="py-2.5 px-3 whitespace-nowrap">{tr('Item Description')}</th>
              {showHsn && <th className="py-2.5 px-2 whitespace-nowrap">{tr('HSN')}</th>}
              {showOpening && <th className="py-2.5 px-2 text-right whitespace-nowrap">{tr('Opening Qty')}</th>}
              {showInwards && <th className="py-2.5 px-2 text-right whitespace-nowrap">{tr('Inward Qty')}</th>}
              {showOutwards && <th className="py-2.5 px-2 text-right whitespace-nowrap">{tr('Outward Qty')}</th>}
              {showClosing && <th className="py-2.5 px-3 text-right text-accent whitespace-nowrap">{tr('Closing Balance')}</th>}
              {showAvgRate && <th className="py-2.5 px-2 text-right whitespace-nowrap">{tr('Avg Rate (₹)')}</th>}
              {showValuationMethod && <th className="py-2.5 px-2 text-center whitespace-nowrap">{tr('Method')}</th>}
              <th className="py-2.5 px-3 text-right text-accent whitespace-nowrap">{tr('Valuation (₹)')}</th>
            </tr>
          </thead>
          <KeyboardList
            as="tbody"
            className="divide-y divide-line"
            items={loading ? [] : flatRows}
            selectedIndex={selectedIndex}
            onSelectIndex={onSelectIndex}
            getKey={(r) => r.key}
            getText={(r) => (r.kind === 'group' ? r.node.name : `${r.item.name} ${r.item.hsnCode}`)}
            onEnter={(r) => {
              if (r.kind === 'group') onToggleGroup?.(r.key);
              else onSelectItem(r.item);
            }}
            onSpace={(_r, idx) => stockMarking.toggleSpaceAt(idx)}
            onShiftSpace={(_r, idx) => stockMarking.markRangeTo(idx)}
            onCtrlSpace={() => stockMarking.toggleAllVisible()}
            onArrowRight={(r, idx) => {
              if (r.kind !== 'group') return;
              if (!r.isOpen) onToggleGroup?.(r.key);
              else if (idx + 1 < flatRows.length) onSelectIndex(idx + 1);
            }}
            onArrowLeft={(r) => {
              if (r.kind === 'group' && r.isOpen) {
                onToggleGroup?.(r.key);
              } else if (r.parentKey) {
                const pIdx = flatRows.findIndex((x) => x.key === r.parentKey);
                if (pIdx !== -1) onSelectIndex(pIdx);
              }
            }}
            onEsc={() => { if (!stockMarking.handleEscWithMarks()) onBack(); }}
            emptyMessage={tr(
              loading
                ? 'Loading stock valuation…'
                : totalCount === 0
                ? 'No stock items yet. Add stock items to track inventory value.'
                : 'No stock items match your active filters.'
            )}
            renderItem={(row, _idx, isSelected) => {
              if (row.kind === 'group') {
                const { node, depth, isOpen } = row;
                return (
                  <tr
                    key={row.key}
                    onClick={() => onToggleGroup?.(row.key)}
                    className={`cursor-pointer transition font-semibold ${
                      isSelected ? 'bg-accent-soft ring-1 ring-inset ring-accent text-fg' : 'bg-surface hover:bg-surface-subtle text-fg'
                    }`}
                  >
                    <td style={{ paddingLeft: `${12 + depth * 18}px` }} className="py-2 pr-3">
                      <div className="flex items-center gap-1.5">
                        {isSelected && <span className="text-accent font-bold">▶</span>}
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5 text-accent shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                        )}
                        <Folder className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>{tm(node.name)}</span>
                        <span className="text-[11px] font-normal text-fg-muted">({node.itemCount})</span>
                      </div>
                    </td>
                    {showHsn && <td className="py-2 px-2 text-fg-muted font-mono">—</td>}
                    {showOpening && <td className="py-2 px-2 text-right font-mono text-fg-muted tabular-nums">{formatQty(node.openingQtyMilli)}</td>}
                    {showInwards && <td className="py-2 px-2 text-right font-mono text-warning tabular-nums">{node.inwardQtyMilli > 0 ? `+${formatQty(node.inwardQtyMilli)}` : '-'}</td>}
                    {showOutwards && <td className="py-2 px-2 text-right font-mono text-success tabular-nums">{node.outwardQtyMilli > 0 ? `-${formatQty(node.outwardQtyMilli)}` : '-'}</td>}
                    {showClosing && <td className="py-2 px-3 text-right font-mono font-bold text-fg bg-app tabular-nums">{formatQty(node.closingQtyMilli)}</td>}
                    {showAvgRate && <td className="py-2 px-2 text-right font-mono text-fg-muted">—</td>}
                    {showValuationMethod && <td className="py-2 px-2 text-center font-mono text-fg-muted">—</td>}
                    <td className="py-2 px-3 text-right font-mono font-bold text-accent bg-app tabular-nums">
                      {formatPaise(node.closingValuePaise)}
                    </td>
                  </tr>
                );
              }
              const item = row.item;
              const markSlot = stockMarking.markedMap.get(row.key);
              return (
                <tr
                  key={row.key}
                  onClick={() => onSelectItem(item)}
                  className={`cursor-pointer transition ${
                    markSlot
                      ? SS_MARK_STYLES[markSlot]
                      : isSelected
                      ? 'bg-row-selected border-l-[3px] border-l-accent font-semibold'
                      : 'hover:bg-row-hover border-l-[3px] border-l-transparent'
                  }`}
                >
                  <td style={{ paddingLeft: `${12 + row.depth * 18}px` }} className="py-2 pr-3 font-semibold text-fg">
                    <div className="flex items-center gap-1.5">
                      {isSelected && <span className="text-accent font-bold">▶</span>}
                      <span>{tm(item.name)}</span>
                      {isSelected && onAlterItem && (
                        <button
                          type="button"
                          tabIndex={-1}
                          title="Alter (Ctrl+Enter)"
                          aria-label={`Alter ${item.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAlterItem(item.id);
                          }}
                          className="ml-auto p-1 rounded hover:bg-surface text-accent hover:text-fg transition"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                  {showHsn && <td className="py-2 px-2 font-mono text-fg-muted text-xs">{item.hsnCode}</td>}
                  {showOpening && (
                    <td className="py-2 px-2 text-right font-mono text-fg-muted tabular-nums">
                      {formatQty(item.openingQtyMilli)} {tm(item.unitSymbol)}
                    </td>
                  )}
                  {showInwards && (
                    <td className="py-2 px-2 text-right font-mono text-warning tabular-nums">
                      {item.inwardQtyMilli > 0 ? `+${formatQty(item.inwardQtyMilli)} ${tm(item.unitSymbol)}` : '-'}
                    </td>
                  )}
                  {showOutwards && (
                    <td className="py-2 px-2 text-right font-mono text-success tabular-nums">
                      {item.outwardQtyMilli > 0 ? `-${formatQty(item.outwardQtyMilli)} ${tm(item.unitSymbol)}` : '-'}
                    </td>
                  )}
                  {showClosing && (
                    <td className="py-2 px-3 text-right font-mono font-bold text-fg bg-app tabular-nums">
                      {item.displayClosingQty || `${formatQty(item.closingQtyMilli)} ${tm(item.unitSymbol)}`}
                    </td>
                  )}
                  {showAvgRate && (
                    <td className="py-2 px-2 text-right font-mono text-fg-muted tabular-nums">
                      {formatPaise(item.avgRatePaise, false)}
                    </td>
                  )}
                  {showValuationMethod && (
                    <td className="py-2 px-2 text-center font-mono text-fg-muted text-[11px]">
                      {(item as any).valuationMethod || 'WEIGHTED_AVG'}
                    </td>
                  )}
                  <td className="py-2 px-3 text-right font-mono font-bold text-accent bg-app tabular-nums">
                    {formatPaise(item.closingValuePaise)}
                  </td>
                </tr>
              );
            }}
          />
          <tfoot className="sticky bottom-0 z-10 bg-app">
            <tr className="bg-app border-t-2 border-accent font-mono font-bold text-xs text-fg">
              <td className="py-3 px-3 uppercase text-accent" colSpan={1 + (showHsn ? 1 : 0) + (showOpening ? 1 : 0) + (showInwards ? 1 : 0) + (showOutwards ? 1 : 0) + (showClosing ? 1 : 0) + (showAvgRate ? 1 : 0) + (showValuationMethod ? 1 : 0)}>
                {tr('Total Stock Valuation')}
              </td>
              <td className="py-3 px-3 text-right text-accent text-sm tabular-nums">
                {formatPaise(totalClosingValuePaise)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <SelectionTray
        summary={stockMarking.summary}
        activeSlot={stockMarking.activeSlot}
        onChangeSlot={stockMarking.setActiveSlot}
        onCopySummary={() => {
          const text = `Marked ${stockMarking.summary.count} stock items | Total Valuation: ${formatPaise(stockMarking.summary.debitPaise)}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked stock valuation copied', detail: text });
        }}
        onClear={stockMarking.clearMarks}
      />
    </div>
  );
};
