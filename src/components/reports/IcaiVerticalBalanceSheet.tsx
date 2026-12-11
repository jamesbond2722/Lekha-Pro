import React, { useMemo, useState } from 'react';
import { IcaiReportLine } from '../../../electron/engine/reports/icaiReports';
import type { ReportGroupMeta } from '../../../electron/engine/reports/types';
import type { BalanceSheetF12Config } from '../../shared/reportF12Config';
import { formatScaledPaise } from '../../utils/formatters';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { KeyboardList } from '../common/KeyboardList';
import { flattenIcaiHierarchy, type IcaiHierarchyRow } from '../../shared/icaiHierarchyFlatten';
import { ICAI_STOCK_LINE_CODES } from '../../shared/stockDrillHelper';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { UNIVERSAL_MARK_ROW_STYLES } from '../../shared/markRowStyles';
import { copyText } from '../../utils/copyText';
import { pushToast } from '../../services/notificationStore';

interface Props {
  lines: IcaiReportLine[];
  groups?: ReportGroupMeta[];
  expandedLines: Set<string>;
  forceExpandAll?: boolean;
  toggleExpand: (lineCode: string) => void;
  onDrillDown?: (name: string) => void;
  onDrillStock?: () => void;
  onBack?: () => void;
  cfg?: BalanceSheetF12Config;
  totalBasisPaise?: number;
}

export const IcaiVerticalBalanceSheet: React.FC<Props> = ({
  lines,
  groups,
  expandedLines,
  forceExpandAll,
  toggleExpand,
  onDrillDown,
  onDrillStock,
  onBack,
  cfg,
  totalBasisPaise = 0
}) => {
  const { tr, tm } = useTranslation();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const scale = cfg?.scale || 'actual';
  const showPct = Boolean(cfg?.showPercentages);
  const showPrev = cfg?.showPreviousPeriod ?? true;
  const forceAllExpanded = forceExpandAll ?? Boolean(cfg?.isDetailed);

  const fmt = (paise: number) =>
    paise < 0 ? `(${formatScaledPaise(Math.abs(paise), scale)})` : formatScaledPaise(paise, scale);

  const visibleRows = useMemo<IcaiHierarchyRow[]>(
    () =>
      flattenIcaiHierarchy({
        lines,
        groups,
        expandedKeys: expandedLines,
        forceAllExpanded,
        showZeroLines: cfg ? Boolean(cfg.showZeroLines) : true
      }),
    [lines, groups, expandedLines, forceAllExpanded, cfg]
  );

  const marking = useRowMarking(
    visibleRows,
    {
      getKey: (r) => r.key,
      getDebitPaise: (r) =>
        r.kind === 'ledger'
          ? Math.abs(r.ledger.amountPaise || 0)
          : r.kind === 'subgroup'
          ? Math.abs(r.node.amountPaise || 0)
          : Math.abs((r.line as any).closingPaise ?? (r.line as any).amount ?? 0),
      getCreditPaise: () => 0
    },
    setSelectedIdx
  );

  return (
    <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
      <div className="bg-surface-subtle px-4 py-2.5 border-b border-line flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-fg">
          {tr('ICAI Non-Corporate Guidance Note Format (Vertical Presentation)')}
        </span>
        <span className="text-xs font-mono text-fg-muted hidden md:inline">
          ↑ ↓ Navigate • Space Mark Colour • Enter / → Expand • ← Collapse
        </span>
        <span className="text-xs font-medium text-accent">
          {tr(forceAllExpanded ? 'Detailed View' : 'Condensed Summary')}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-surface-subtle text-fg-secondary font-semibold text-xs border-b border-line">
            <tr>
              <th className="py-2.5 px-4 w-3/5">{tr('Particulars')}</th>
              <th className="py-2.5 px-3 w-16 text-center">{tr('Note No.')}</th>
              <th className="py-2.5 px-4 text-right">{tr('Current Period')}</th>
              {showPct && <th className="py-2.5 px-3 text-right w-20">{tr('% Share')}</th>}
              {showPrev && <th className="py-2.5 px-4 text-right">{tr('Previous Period')}</th>}
            </tr>
          </thead>
          <KeyboardList
            as="tbody"
            className="divide-y divide-line/60 tabular-nums"
            items={visibleRows}
            selectedIndex={selectedIdx}
            onSelectIndex={setSelectedIdx}
            getKey={(r) => r.key}
            getText={(r) => r.text}
            onEnter={(r) => {
              if (r.kind === 'ledger') {
                onDrillDown?.(r.ledger.name);
              } else if (ICAI_STOCK_LINE_CODES.has(r.line.lineCode)) {
                onDrillStock?.();
              } else if (r.hasChildren) {
                toggleExpand(r.toggleKey);
              }
            }}
            onSpace={(_r, idx) => marking.toggleSpaceAt(idx)}
            onShiftSpace={(_r, idx) => marking.markRangeTo(idx)}
            onCtrlSpace={() => marking.toggleAllVisible()}
            onArrowRight={(r, idx) => {
              if (r.kind === 'ledger' || !r.hasChildren) return;
              if (!r.isExpanded) toggleExpand(r.toggleKey);
              else if (idx + 1 < visibleRows.length) setSelectedIdx(idx + 1);
            }}
            onArrowLeft={(r) => {
              if (r.kind !== 'ledger' && r.hasChildren && r.isExpanded) {
                toggleExpand(r.toggleKey);
              } else if (r.parentKey) {
                const pIdx = visibleRows.findIndex((x) => x.key === r.parentKey);
                if (pIdx !== -1) setSelectedIdx(pIdx);
              }
            }}
            onEsc={() => { if (!marking.handleEscWithMarks()) onBack?.(); }}
            emptyMessage="No Balance Sheet lines match the active filters."
            renderItem={(row, _idx, isSelected) => {
              const markSlot = marking.markedMap.get(row.key);
              if (row.kind === 'ledger') {
                const l = row.ledger;
                return (
                  <tr
                    key={row.key}
                    onClick={() => onDrillDown?.(l.name)}
                    className={`cursor-pointer text-xs transition ${
                      isSelected
                        ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold text-fg'
                        : 'bg-surface-subtle hover:bg-app text-fg-secondary'
                    }`}
                  >
                    <td style={{ paddingLeft: `${20 + row.depth * 20}px` }} className="py-1.5 pr-4 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        {isSelected && <span className="text-accent font-bold">▶</span>}
                        <span className="inline-flex items-center gap-1.5 text-sm"><span aria-hidden="true" className="inline-block w-2.5 h-3.5 border-l border-b border-line-strong rounded-bl-sm shrink-0" /><span>{tm(l.name)}</span></span>
                      </span>
                      {l.isOppositeBalance && (
                        <span className="text-xs text-accent bg-surface px-1.5 py-0.5 rounded border border-line">
                          Opposite Balance
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-center text-fg-muted">—</td>
                    <td className="py-1.5 px-4 text-right text-fg">{formatScaledPaise(l.amountPaise, scale)}</td>
                    {showPct && <td className="py-1.5 px-3 text-right text-fg-muted">—</td>}
                    {showPrev && <td className="py-1.5 px-4 text-right text-fg-muted">—</td>}
                  </tr>
                );
              }

              if (row.kind === 'subgroup') {
                const { node, depth, isExpanded, hasChildren, toggleKey } = row;
                return (
                  <tr
                    key={row.key}
                    onClick={() => hasChildren && toggleExpand(toggleKey)}
                    className={`cursor-pointer text-xs transition font-semibold ${
                      isSelected
                        ? 'bg-accent-soft ring-1 ring-inset ring-accent text-fg'
                        : 'bg-surface/80 hover:bg-surface-subtle text-fg'
                    }`}
                  >
                    <td style={{ paddingLeft: `${16 + depth * 20}px` }} className="py-1.5 pr-4 flex items-center gap-1.5">
                      {isSelected && <span className="text-accent font-bold">▶</span>}
                      {hasChildren && (
                        <span className="text-fg-muted">
                          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </span>
                      )}
                      <span>{tm(node.name)}</span>
                    </td>
                    <td className="py-1.5 px-3 text-center text-fg-muted">—</td>
                    <td className="py-1.5 px-4 text-right font-mono text-fg">{fmt(node.amountPaise)}</td>
                    {showPct && <td className="py-1.5 px-3 text-right text-fg-muted">—</td>}
                    {showPrev && <td className="py-1.5 px-4 text-right text-fg-muted">—</td>}
                  </tr>
                );
              }

              const { line, depth, hasChildren, isExpanded, toggleKey } = row;
              const isGrandTotal = line.isTotal;
              const pct = totalBasisPaise > 0 ? ((Math.abs(line.currentAmountPaise) / totalBasisPaise) * 100).toFixed(1) : '0.0';

              const isStockLine = ICAI_STOCK_LINE_CODES.has(line.lineCode);

              return (
                <tr
                  key={row.key}
                  onClick={() => {
                    if (isStockLine) onDrillStock?.();
                    else if (hasChildren) toggleExpand(toggleKey);
                  }}
                  className={`transition ${
                    isSelected
                      ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold text-fg'
                      : isGrandTotal
                      ? 'bg-accent-soft font-bold text-accent border-t-2 border-accent'
                      : line.isHeader
                      ? `bg-surface font-semibold text-fg ${hasChildren ? 'cursor-pointer hover:bg-surface-subtle' : ''}`
                      : hasChildren || isStockLine
                      ? 'hover:bg-surface-subtle cursor-pointer text-fg'
                      : 'text-fg-secondary'
                  }`}
                >
                  <td style={{ paddingLeft: `${16 + depth * 20}px` }} className="py-2 pr-4 flex items-center space-x-1.5">
                    {isSelected && <span className="text-accent font-bold">▶</span>}
                    {hasChildren && (
                      <span className="text-fg-muted">
                        {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      </span>
                    )}
                    <span className={line.isHeader || isGrandTotal ? 'font-bold' : ''}>{tr(line.label)}</span>
                  </td>
                  <td className="py-2 px-3 text-center text-fg-muted">{line.noteNo || '—'}</td>
                  <td className={`py-2 px-4 text-right font-medium ${isGrandTotal ? 'text-accent text-sm font-bold' : ''}`}>
                    {fmt(line.currentAmountPaise)}
                  </td>
                  {showPct && (
                    <td className="py-2 px-3 text-right text-fg-muted">{line.isHeader ? '—' : `${pct}%`}</td>
                  )}
                  {showPrev && (
                    <td className="py-2 px-4 text-right text-fg-muted">
                      {line.previousAmountPaise !== 0 ? fmt(line.previousAmountPaise) : '—'}
                    </td>
                  )}
                </tr>
              );
            }}
          />
        </table>
      </div>
          <SelectionTray
        summary={marking.summary}
        activeSlot={marking.activeSlot}
        onChangeSlot={marking.setActiveSlot}
        onCopySummary={() => {
          const text = `Balance Sheet marked (${marking.summary.count} rows) | Total: ${fmt(marking.summary.debitPaise)}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked Balance Sheet totals copied', detail: text });
        }}
        onClear={marking.clearMarks}
      />
    </div>
  );
};
