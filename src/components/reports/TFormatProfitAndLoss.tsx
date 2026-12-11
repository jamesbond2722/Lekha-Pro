import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { PnlF12Config } from '../../shared/reportF12Config';
import { formatScaledPaise } from '../../utils/formatters';
import type { PnlView } from './reportViewModels';
import { useTranslation } from '../../i18n/LanguageContext';
import { KeyboardList } from '../common/KeyboardList';
import type { TFormatTreeRow } from '../../shared/tformatTree';
import { buildTFormatPnlRows } from '../../shared/tformatPnlRows';
import { useReportExpansion } from '../../hooks/useReportExpansion';

import { TFORMAT_STOCK_ROW_IDS } from '../../shared/stockDrillHelper';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { UNIVERSAL_MARK_ROW_STYLES } from '../../shared/markRowStyles';
import { copyText } from '../../utils/copyText';
import { pushToast } from '../../services/notificationStore';

interface Props {
  pnl: PnlView;
  netProfit: number;
  cfg: PnlF12Config;
  onDrillLedger?: (name: string) => void;
  onDrillStock?: () => void;
  onBack?: () => void;
}

export const TFormatProfitAndLoss: React.FC<Props> = ({ pnl, netProfit, cfg, onDrillLedger, onDrillStock, onBack }) => {
  const { tr, tm } = useTranslation();
  const [activePane, setActivePane] = useState<'left' | 'right'>('left');
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(0);
  const { expandedKeys: expandedIds, toggleKey: toggleId } = useReportExpansion(
    undefined,
    'tformatPnlExpanded',
    cfg.isDetailed
  );
  const fmt = (p: number) => formatScaledPaise(p, cfg.scale);

  const { debitRows, creditRows } = useMemo(
    () => buildTFormatPnlRows({ pnl, cfg, expandedIds, tr }),
    [pnl, cfg, expandedIds, tr]
  );

  const combinedRows = useMemo(
    () => [
      ...debitRows.map((r) => ({ ...r, _side: 'Dr' as const })),
      ...creditRows.map((r) => ({ ...r, _side: 'Cr' as const }))
    ],
    [debitRows, creditRows]
  );

  const marking = useRowMarking(combinedRows, {
    getKey: (r) => r.id,
    getDebitPaise: (r) => (r._side === 'Dr' ? Math.abs(r.amountPaise || 0) : 0),
    getCreditPaise: (r) => (r._side === 'Cr' ? Math.abs(r.amountPaise || 0) : 0)
  });

  const handleRowAction = (row: TFormatTreeRow) => {
    if (TFORMAT_STOCK_ROW_IDS.has(row.id)) {
      onDrillStock?.();
      return;
    }
    if (row.ledgerName) {
      onDrillLedger?.(row.ledgerName);
      return;
    }
    if (row.toggleKey) toggleId(row.toggleKey);
  };

  const renderRow = (pane: 'left' | 'right', row: TFormatTreeRow, isSelected: boolean) => {
    const active = isSelected && activePane === pane;
    const markSlot = marking.markedMap.get(row.id);
    const isLedger = Boolean(row.ledgerName);
    const isMainRow = row.depth === 0 || row.bold || !isLedger;
    const textClass =
      row.tone === 'accent' ? 'text-accent' : 'text-fg';

    return (
      <div
        key={row.id}
        onClick={() => handleRowAction(row)}
        style={{ paddingLeft: `${10 + row.depth * 18}px` }}
        className={`flex justify-between items-center py-1.5 pr-2.5 border-b border-line/60 last:border-b-0 cursor-pointer transition text-xs ${
          isLedger ? 'hover:text-accent' : ''
        } ${row.divider ? 'border-t-2 border-line-strong mt-1 pt-2 font-bold' : ''} ${
          markSlot
            ? UNIVERSAL_MARK_ROW_STYLES[markSlot]
            : active
            ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold text-fg'
            : isMainRow
            ? 'bg-surface-subtle/50 hover:bg-surface-subtle'
            : 'bg-surface hover:bg-row-hover'
        }`}
      >
        <span className={`flex items-center gap-1.5 ${row.bold ? 'font-semibold' : ''} ${textClass}`}>
          {active && <span className="text-accent font-bold">▶</span>}
          {row.hasChildren &&
            (row.isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-accent shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-fg-muted shrink-0" />
            ))}
          <span>{row.ledgerName ? tm(row.ledgerName) : row.label}</span>
        </span>
        {row.amountPaise !== undefined && (
          <span className={`font-mono ${row.bold ? 'font-semibold' : ''} ${row.tone === 'accent' ? 'text-accent' : 'text-fg'}`}>
            {fmt(row.amountPaise)}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="bg-surface border border-line rounded-lg overflow-hidden shadow-sm">
      <div className="bg-surface px-4 py-2 border-b border-line flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold uppercase font-mono text-fg">{tr('Trading & Profit / Loss Statement')}</span>
        <span className="text-[11px] font-mono text-fg-muted hidden md:inline print:hidden">
          ↑ ↓ Navigate • ← → Switch Side • Space Mark Colour • Enter Expand / Open
        </span>
        <span className="text-xs font-mono text-accent">
          {tr('Classic Trading & P&L')} • {tr(cfg.isDetailed ? 'Detailed' : 'Condensed')}
        </span>
      </div>

      <div className="print-tformat-grid grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 divide-y md:divide-y-0 md:divide-x print:divide-y-0 print:divide-x divide-line text-xs">
        <div className="p-4 flex flex-col justify-between space-y-2">
          <div>
            <div className="text-xs font-bold font-mono uppercase text-accent border-b border-line pb-1 mb-2 flex justify-between">
              <span>{tr('Expenses & Debits')}</span>
              <span>{tr('Amount')}</span>
            </div>
            <KeyboardList
              as="div"
              className="space-y-0.5"
              items={debitRows}
              active={activePane === 'left'}
              selectedIndex={leftIdx}
              onSelectIndex={(idx) => {
                setActivePane('left');
                setLeftIdx(idx);
              }}
              getKey={(r) => r.id}
              getText={(r) => r.label}
              onEnter={handleRowAction}
              onSpace={(_r, idx) => marking.toggleSpaceAt(idx)}
              onShiftSpace={(_r, idx) => marking.markRangeTo(idx)}
              onCtrlSpace={() => marking.toggleAllVisible()}
              onArrowRight={() => creditRows.length > 0 && setActivePane('right')}
              onEsc={() => { if (!marking.handleEscWithMarks()) onBack?.(); }}
              renderItem={(r, _i, isSel) => renderRow('left', r, isSel)}
            />
          </div>
          {netProfit >= 0 && (
            <div className="mt-4 pt-2 border-t-2 border-accent flex justify-between font-mono font-bold text-sm text-success bg-app p-2 rounded">
              <span>{tr('Nett Profit')}</span>
              <span>{fmt(netProfit)}</span>
            </div>
          )}
        </div>

        <div className="p-4 flex flex-col justify-between space-y-2">
          <div>
            <div className="text-xs font-bold font-mono uppercase text-accent border-b border-line pb-1 mb-2 flex justify-between">
              <span>{tr('Incomes & Credits')}</span>
              <span>{tr('Amount')}</span>
            </div>
            <KeyboardList
              as="div"
              className="space-y-0.5"
              items={creditRows}
              active={activePane === 'right'}
              selectedIndex={rightIdx}
              onSelectIndex={(idx) => {
                setActivePane('right');
                setRightIdx(idx);
              }}
              getKey={(r) => r.id}
              getText={(r) => r.label}
              onEnter={handleRowAction}
              onSpace={(_r, idx) => marking.toggleSpaceAt(debitRows.length + idx)}
              onShiftSpace={(_r, idx) => marking.markRangeTo(debitRows.length + idx)}
              onCtrlSpace={() => marking.toggleAllVisible()}
              onArrowLeft={() => debitRows.length > 0 && setActivePane('left')}
              onEsc={() => { if (!marking.handleEscWithMarks()) onBack?.(); }}
              renderItem={(r, _i, isSel) => renderRow('right', r, isSel)}
            />
          </div>
          {netProfit < 0 && (
            <div className="mt-4 pt-2 border-t-2 border-danger flex justify-between font-mono font-bold text-sm text-danger bg-app p-2 rounded">
              <span>{tr('Nett Loss')}</span>
              <span>{fmt(Math.abs(netProfit))}</span>
            </div>
          )}
        </div>
      </div>
          <SelectionTray
        summary={marking.summary}
        activeSlot={marking.activeSlot}
        onChangeSlot={marking.setActiveSlot}
        onCopySummary={() => {
          const text = `P&L marked (${marking.summary.count} rows) | Expenses: ${fmt(marking.summary.debitPaise)} | Incomes: ${fmt(marking.summary.creditPaise)} | Net: ${fmt(marking.summary.netDiffPaise)}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked P&L totals copied', detail: text });
        }}
        onClear={marking.clearMarks}
      />
    </div>
  );
};
