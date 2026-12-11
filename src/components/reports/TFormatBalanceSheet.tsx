import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatScaledPaise, SCALE_UNIT_LABELS, type ReportScaleFactor } from '../../utils/formatters';
import type { BsView } from './reportViewModels';
import { useTranslation } from '../../i18n/LanguageContext';
import { KeyboardList } from '../common/KeyboardList';
import type { TFormatTreeRow } from '../../shared/tformatTree';
import { buildTFormatBalanceSheetRows } from '../../shared/tformatReportRows';
import { useReportExpansion } from '../../hooks/useReportExpansion';
import { TFORMAT_STOCK_ROW_IDS } from '../../shared/stockDrillHelper';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { UNIVERSAL_MARK_ROW_STYLES } from '../../shared/markRowStyles';
import { copyText } from '../../utils/copyText';
import { pushToast } from '../../services/notificationStore';

interface Props {
  bs: BsView;
  scale?: ReportScaleFactor;
  isDetailed?: boolean;
  onDrillLedger?: (name: string) => void;
  onDrillStock?: () => void;
  onBack?: () => void;
}

export const TFormatBalanceSheet: React.FC<Props> = ({
  bs,
  scale = 'actual',
  isDetailed = false,
  onDrillLedger,
  onDrillStock,
  onBack
}) => {
  const { tr, tm } = useTranslation();
  const [activePane, setActivePane] = useState<'left' | 'right'>('left');
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(0);
  const { expandedKeys: expandedIds, toggleKey: toggleId } = useReportExpansion(
    undefined,
    'tformatBsExpanded',
    isDetailed
  );

  const fmt = (p: number) => formatScaledPaise(p, scale);
  const { liabilityRows, assetRows } = useMemo(
    () => buildTFormatBalanceSheetRows({ bs, expandedIds, isDetailed, tr }),
    [bs, expandedIds, isDetailed, tr]
  );

  const combinedRows = useMemo(
    () => [
      ...liabilityRows.map((r) => ({ ...r, _side: 'Cr' as const })),
      ...assetRows.map((r) => ({ ...r, _side: 'Dr' as const }))
    ],
    [liabilityRows, assetRows]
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
    if (row.id === 'l-cl-hdr' || row.id === 'a-ca-hdr') {
      toggleId(`collapse:${row.id}`);
      return;
    }
    if (row.toggleKey) toggleId(row.toggleKey);
  };

  const renderRow = (pane: 'left' | 'right', row: TFormatTreeRow, isSelected: boolean) => {
    const active = isSelected && activePane === pane;
    const markSlot = marking.markedMap.get(row.id);
    const isSection = row.tone === 'section';
    const labelColor = isSection
      ? 'text-fg font-bold uppercase tracking-wide'
      : row.tone === 'success'
      ? 'text-success'
      : 'text-fg';
    const amountColor =
      row.tone === 'success' ? 'text-success' : row.tone === 'accent' ? 'text-accent' : 'text-fg';
    const isMainRow = row.depth === 0 || isSection || row.bold;

    return (
      <div
        key={row.id}
        onClick={() => handleRowAction(row)}
        style={{ paddingLeft: `${10 + row.depth * 18}px` }}
        className={`flex justify-between items-center py-1.5 pr-2.5 border-b border-line/60 last:border-b-0 cursor-pointer transition text-xs ${
          markSlot
            ? UNIVERSAL_MARK_ROW_STYLES[markSlot]
            : active
            ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold text-fg'
            : isMainRow
            ? 'bg-surface-subtle/50 hover:bg-surface-subtle'
            : 'bg-surface hover:bg-row-hover'
        } ${isSection ? 'border-t border-line' : ''}`}
      >
        <span className={`flex items-center gap-1.5 ${row.bold ? 'font-semibold' : ''} ${labelColor}`}>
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
          <span className={`font-mono ${row.bold ? 'font-semibold' : ''} ${amountColor}`}>
            {fmt(row.amountPaise)}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
      <div className="bg-surface-subtle px-4 py-2.5 border-b border-line flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-fg">
          {tr('Classic Balance Sheet (Liabilities & Assets)')}
        </span>
        <span className="text-xs font-mono text-fg-muted hidden md:inline">
          ↑ ↓ Navigate • ← → Switch Side • Space Mark Colour • Enter Expand / Open
        </span>
        <span className="text-xs font-medium text-accent">
          {scale === 'actual' ? tr('Amounts in INR (₹)') : tr(`Amounts in ${SCALE_UNIT_LABELS[scale]}`)}
        </span>
      </div>

      <div className="print-tformat-grid grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 divide-y md:divide-y-0 md:divide-x print:divide-y-0 print:divide-x divide-line text-xs tabular-nums">
        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-accent border-b border-line pb-1.5 mb-2 flex justify-between">
              <span>{tr('Liabilities & Capital')}</span>
              <span>{tr('Amount (₹)')}</span>
            </div>
            <KeyboardList
              as="div"
              className="space-y-0.5"
              items={liabilityRows}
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
              onArrowRight={() => assetRows.length > 0 && setActivePane('right')}
              onEsc={() => { if (!marking.handleEscWithMarks()) onBack?.(); }}
              renderItem={(row, _idx, isSel) => renderRow('left', row, isSel)}
            />
          </div>

          <div className="mt-6 pt-3 border-t-2 border-accent flex justify-between font-mono font-bold text-sm text-accent bg-app p-2 rounded">
            <span>{tr('Total Liabilities')}</span>
            <span>{fmt(bs.liabilities.totalLiabilitiesPaise)}</span>
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold font-mono uppercase text-accent border-b border-line pb-1 mb-2 flex justify-between">
              <span>{tr('Assets & Holdings')}</span>
              <span>{tr('Amount (₹)')}</span>
            </div>
            <KeyboardList
              as="div"
              className="space-y-0.5"
              items={assetRows}
              active={activePane === 'right'}
              selectedIndex={rightIdx}
              onSelectIndex={(idx) => {
                setActivePane('right');
                setRightIdx(idx);
              }}
              getKey={(r) => r.id}
              getText={(r) => r.label}
              onEnter={handleRowAction}
              onSpace={(_r, idx) => marking.toggleSpaceAt(liabilityRows.length + idx)}
              onShiftSpace={(_r, idx) => marking.markRangeTo(liabilityRows.length + idx)}
              onCtrlSpace={() => marking.toggleAllVisible()}
              onArrowLeft={() => liabilityRows.length > 0 && setActivePane('left')}
              onEsc={() => { if (!marking.handleEscWithMarks()) onBack?.(); }}
              renderItem={(row, _idx, isSel) => renderRow('right', row, isSel)}
            />
          </div>

          <div className="mt-6 pt-3 border-t-2 border-accent flex justify-between font-mono font-bold text-sm text-accent bg-app p-2 rounded">
            <span>{tr('Total Assets')}</span>
            <span>{fmt(bs.assets.totalAssetsPaise)}</span>
          </div>
        </div>
      </div>
          <SelectionTray
        summary={marking.summary}
        activeSlot={marking.activeSlot}
        onChangeSlot={marking.setActiveSlot}
        onCopySummary={() => {
          const text = `Balance Sheet marked (${marking.summary.count} rows) | Assets: ${fmt(marking.summary.debitPaise)} | Liabilities: ${fmt(marking.summary.creditPaise)} | Diff: ${fmt(marking.summary.netDiffPaise)}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked Balance Sheet totals copied', detail: text });
        }}
        onClear={marking.clearMarks}
      />
    </div>
  );
};
