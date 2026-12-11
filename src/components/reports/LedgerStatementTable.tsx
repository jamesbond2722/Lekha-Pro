import React, { useMemo, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import type { LedgerStatementF12Config } from '../../shared/reportF12Config';
import type { FullLedgerRow, LedgerMonthlyRow } from '../../../electron/engine/reports/ledgerStatementEngine';
import { KeyboardList } from '../common/KeyboardList';
import { LedgerMonthlySummaryView } from './LedgerMonthlySummaryView';
import { useTranslation } from '../../i18n/LanguageContext';
import { useStickyScrollPadding } from '../../hooks/useTableFit';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { RowContextMenu } from '../ui/RowContextMenu';
import { pushToast } from '../../services/notificationStore';
import type { MarkColorSlot } from '../ui/DataTable';

const MARK_ROW_STYLES: Record<MarkColorSlot, string> = {
  1: 'border-l-[3px] border-l-mark-1 bg-mark-1-soft font-semibold',
  2: 'border-l-[3px] border-l-mark-2 bg-mark-2-soft font-semibold',
  3: 'border-l-[3px] border-l-mark-3 bg-mark-3-soft font-semibold',
  4: 'border-l-[3px] border-l-mark-4 bg-mark-4-soft font-semibold',
};

export const formatDrCrPaise = (signedPaise: number): string => {
  if (signedPaise === 0) return '₹0.00';
  return `${formatPaise(Math.abs(signedPaise))} ${signedPaise >= 0 ? 'Dr' : 'Cr'}`;
};

interface Props {
  cfg: LedgerStatementF12Config;
  rows: FullLedgerRow[];
  monthly: LedgerMonthlyRow[];
  openingPaise?: number;
  totalDrPaise: number;
  totalCrPaise: number;
  closingPaise: number;
  onOpenVoucher: (row: FullLedgerRow) => void;
  onDrillMonth: (m: LedgerMonthlyRow) => void;
  selectedIndex?: number;
  onSelectIndex?: (idx: number) => void;
}

export const LedgerStatementTable: React.FC<Props> = ({
  cfg,
  rows,
  monthly,
  openingPaise = 0,
  totalDrPaise,
  totalCrPaise,
  closingPaise,
  onOpenVoucher,
  onDrillMonth,
  selectedIndex,
  onSelectIndex
}) => {
  const { tr, tm } = useTranslation();
  const scrollRef = useStickyScrollPadding<HTMLDivElement>();
  const [expandedItemsIds, setExpandedItemsIds] = useState<Set<string>>(() => new Set());
  const [ctxMenu, setCtxMenu] = useState<{ pos: { x: number; y: number }; row: FullLedgerRow; idx: number } | null>(null);
  const marking = useRowMarking(
    rows,
    { getKey: (r) => r.id, getDebitPaise: (r) => r.debitPaise || 0, getCreditPaise: (r) => r.creditPaise || 0 },
    onSelectIndex,
  );

  const toggleExpandItems = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setExpandedItemsIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };



  if (cfg.viewMode === 'monthly') {
    return (
      <LedgerMonthlySummaryView
        monthly={monthly}
        openingPaise={openingPaise}
        closingPaise={closingPaise}
        onDrillMonth={onDrillMonth}
      />
    );
  }

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 bg-surface border border-line rounded-xl overflow-auto shadow-sm print:overflow-visible">
      <table className="w-full text-xs text-left border-collapse tabular-nums">
        <thead className="sticky top-0 z-10 bg-surface-subtle">
          <tr className="bg-surface-subtle border-b border-line font-semibold text-fg-secondary">
            <th className="py-2.5 px-3 whitespace-nowrap">{tr('Date')}</th>
            <th className="py-2.5 px-3 whitespace-nowrap">{tr('Particulars')}</th>
            <th className="py-2.5 px-2 whitespace-nowrap">{tr('Vch Type')}</th>
            {cfg.showVoucherNo && <th className="py-2.5 px-2 whitespace-nowrap">{tr('Vch No')}</th>}
            <th className="py-2.5 px-3 text-right whitespace-nowrap">{tr('Debit (₹)')}</th>
            <th className="py-2.5 px-3 text-right whitespace-nowrap">{tr('Credit (₹)')}</th>
            {cfg.showRunningBalance && (
              <th
                className="py-2.5 px-3 text-right text-accent whitespace-nowrap"
                title={cfg.sortOrder !== 'date_asc' ? 'Running balance follows chronological (1st -> 31st) order' : undefined}
              >
                {tr(cfg.sortOrder !== 'date_asc' ? 'Bal (As On Date)' : 'Running Bal')}
              </th>
            )}
          </tr>
        </thead>
        <KeyboardList
          as="tbody"
          className="divide-y divide-line"
          items={rows}
          selectedIndex={selectedIndex}
          onSelectIndex={onSelectIndex}
          getKey={(r) => r.id}
          getText={(r) => `${r.particulars} ${r.voucherNumber}`}
          onEnter={onOpenVoucher}
          onSpace={(_row, idx) => marking.toggleSpaceAt(idx)}
          onShiftSpace={(_row, idx) => marking.markRangeTo(idx)}
          onCtrlSpace={() => marking.toggleAllVisible()}
          onEsc={() => marking.handleEscWithMarks()}
          emptyMessage="No transactions found for this ledger in the selected period."
          renderItem={(row, idx, isSel) => {
            const markSlot = marking.markedMap.get(row.id);
            const structuredEntries = row.entries || [];
            const tooltipLines = structuredEntries.length > 0
              ? structuredEntries.map((en) => `${en.side} ${en.ledgerName}: ${formatPaise(en.amountPaise, false)}`).join('\n')
              : row.entriesSummary;
            const isItemsExpanded = expandedItemsIds.has(row.id);

            return (
              <tr
                key={row.id}
                onClick={() => onOpenVoucher(row)}
                onContextMenu={(e) => { e.preventDefault(); onSelectIndex?.(idx); setCtxMenu({ pos: { x: e.clientX, y: e.clientY }, row, idx }); }}
                className={`cursor-pointer align-top transition ${
                  markSlot
                    ? MARK_ROW_STYLES[markSlot]
                    : isSel
                    ? 'bg-row-selected border-l-[3px] border-l-accent'
                    : 'hover:bg-row-hover border-l-[3px] border-l-transparent'
                }`}
              >
                <td className="py-1.5 px-3 text-fg-secondary whitespace-nowrap">
                  {formatDateToDisplay(row.date)}
                </td>
                <td className="py-1.5 px-3 text-fg w-full max-w-0">
                  <div className="font-semibold truncate" title={tooltipLines || tm(row.particulars)}>
                    {isSel ? '▶ ' : ''}{tm(row.particulars)}
                  </div>

                  {cfg.isDetailed && structuredEntries.length > 0 && (
                    <div className="mt-1 pl-3 border-l border-line space-y-0.5 text-[11px] text-fg-muted">
                      {structuredEntries.map((en, eIdx) => (
                        <div key={eIdx} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            <span className="font-semibold text-fg-secondary mr-1.5">{en.side}</span>
                            {tm(en.ledgerName)}
                          </span>
                          <span className="shrink-0 tabular-nums">{formatPaise(en.amountPaise, false)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {cfg.isDetailed && row.itemsSummary && (
                    <div className="mt-1 pl-3 text-[11px] text-fg-muted">
                      <span className={isItemsExpanded ? '' : 'line-clamp-2'}>
                        Items: {row.itemsSummary}
                      </span>
                      {row.itemsSummary.length > 90 && (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => toggleExpandItems(e, row.id)}
                          className="ml-1 text-accent hover:underline font-medium"
                        >
                          {isItemsExpanded ? 'show less' : 'show more'}
                        </button>
                      )}
                    </div>
                  )}

                  {(cfg.isDetailed || cfg.showNarration) && row.narration && (
                    <div className="mt-0.5 pl-3 truncate text-[11px] text-fg-muted italic" title={row.narration}>
                      {row.narration}
                    </div>
                  )}
                </td>
                <td className="py-1.5 px-2 text-fg-secondary whitespace-nowrap">{tr(row.voucherType)}</td>
                {cfg.showVoucherNo && <td className="py-1.5 px-2 text-fg-secondary whitespace-nowrap">{row.voucherNumber}</td>}
                <td className="py-1.5 px-3 text-right font-semibold text-fg whitespace-nowrap">
                  <div>{row.debitPaise > 0 ? formatPaise(row.debitPaise, false) : ''}</div>
                  {cfg.isDetailed && structuredEntries.length > 0 && (
                    <div className="mt-1 space-y-0.5 text-[11px] font-normal text-fg-muted">
                      {structuredEntries.map((en, eIdx) => (
                        <div key={eIdx}>{en.side === 'Dr' ? formatPaise(en.amountPaise, false) : ' '}</div>
                      ))}
                    </div>
                  )}
                </td>
                <td className="py-1.5 px-3 text-right font-semibold text-fg whitespace-nowrap">
                  <div>{row.creditPaise > 0 ? formatPaise(row.creditPaise, false) : ''}</div>
                  {cfg.isDetailed && structuredEntries.length > 0 && (
                    <div className="mt-1 space-y-0.5 text-[11px] font-normal text-fg-muted">
                      {structuredEntries.map((en, eIdx) => (
                        <div key={eIdx}>{en.side === 'Cr' ? formatPaise(en.amountPaise, false) : ' '}</div>
                      ))}
                    </div>
                  )}
                </td>
                {cfg.showRunningBalance && (
                  <td className="py-1.5 px-3 text-right font-semibold text-accent whitespace-nowrap">
                    {formatDrCrPaise(row.runningBalancePaise)}
                  </td>
                )}
              </tr>
            );
          }}
        />
        <tfoot className="sticky bottom-0 z-10">
          <tr className="bg-accent-soft border-t-2 border-accent font-bold text-xs">
            <td colSpan={cfg.showVoucherNo ? 4 : 3} className="py-2.5 px-3 text-fg">
              {tr('Total')} ({rows.length}) • {tr('Closing Balance')}: {formatDrCrPaise(closingPaise)}

            </td>
            <td className="py-2.5 px-3 text-right text-fg">{formatPaise(totalDrPaise, false)}</td>
            <td className="py-2.5 px-3 text-right text-fg">{formatPaise(totalCrPaise, false)}</td>
            {cfg.showRunningBalance && (
              <td className="py-2.5 px-3 text-right text-accent">{formatDrCrPaise(closingPaise)}</td>
            )}
          </tr>
        </tfoot>
      </table>
      <RowContextMenu
        position={ctxMenu?.pos || null}
        onClose={() => setCtxMenu(null)}
        actions={ctxMenu ? [
          { id: 'open', label: 'Open Voucher', shortcut: 'Enter', onSelect: () => onOpenVoucher(ctxMenu.row) },
          { id: 'mark', label: 'Mark / Unmark Row', shortcut: 'Space', onSelect: () => marking.toggleSpaceAt(ctxMenu.idx) },
        ] : []}
      />
      <SelectionTray
        summary={marking.summary}
        activeSlot={marking.activeSlot}
        onChangeSlot={marking.setActiveSlot}
        onCopySummary={() => {
          const text = `Marked ${marking.summary.count} ledger rows | Dr: ${formatPaise(marking.summary.debitPaise)} | Cr: ${formatPaise(marking.summary.creditPaise)} | Net: ${formatPaise(marking.summary.netDiffPaise)} ${marking.summary.netSide}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked ledger totals copied', detail: text });
        }}
        onClear={marking.clearMarks}
      />
    </div>
  );
};
