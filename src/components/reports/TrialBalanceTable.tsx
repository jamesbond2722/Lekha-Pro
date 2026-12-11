import React, { useMemo, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { TrialBalanceGroupMeta, TrialBalanceItem } from '../../types/reportTypes';
import type { TrialBalanceF12Config } from '../../shared/reportF12Config';
import {
  buildTrialBalanceTree,
  flattenTrialBalanceTree,
  sortTrialBalanceLedgers
} from '../../shared/trialBalanceGrouping';
import { formatScaledPaise } from '../../utils/formatters';
import { KeyboardList } from '../common/KeyboardList';
import { useTranslation } from '../../i18n/LanguageContext';
import { TrialBalanceAmountCells, TrialBalanceTableHead } from './TrialBalanceColumns';
import { useStickyScrollPadding } from '../../hooks/useTableFit';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { pushToast } from '../../services/notificationStore';
import { formatPaise } from '../../utils/formatters';
import type { MarkColorSlot } from '../ui/DataTable';

const TB_MARK_STYLES: Record<MarkColorSlot, string> = {
  1: 'border-l-[3px] border-l-mark-1 bg-mark-1-soft font-semibold text-fg',
  2: 'border-l-[3px] border-l-mark-2 bg-mark-2-soft font-semibold text-fg',
  3: 'border-l-[3px] border-l-mark-3 bg-mark-3-soft font-semibold text-fg',
  4: 'border-l-[3px] border-l-mark-4 bg-mark-4-soft font-semibold text-fg',
};

interface Props {
  items: TrialBalanceItem[];
  groups?: TrialBalanceGroupMeta[];
  cfg: TrialBalanceF12Config;
  expandedGroups: Set<string>;
  forceExpandAll?: boolean;
  selectedIndex?: number;
  onSelectIndex?: (index: number) => void;
  onToggleGroup: (groupKey: string) => void;
  onDrillLedger: (item: TrialBalanceItem) => void;
  onBack: () => void;
  showOpeningDiffRow?: boolean;
  totals: {
    totalOpeningDrPaise: number;
    totalOpeningCrPaise: number;
    totalDebitPaise: number;
    totalCreditPaise: number;
    totalClosingDrPaise: number;
    totalClosingCrPaise: number;
  };
}

export const TrialBalanceTable: React.FC<Props> = ({
  items,
  groups,
  cfg,
  expandedGroups,
  forceExpandAll,
  selectedIndex,
  onSelectIndex,
  onToggleGroup,
  onDrillLedger,
  onBack,
  showOpeningDiffRow = true,
  totals
}) => {
  const { tr, tm } = useTranslation();
  const scrollRef = useStickyScrollPadding<HTMLDivElement>();
  const sortedLedgers = useMemo(() => sortTrialBalanceLedgers(items, cfg.sortBy), [items, cfg.sortBy]);
  const treeRoots = useMemo(
    () => buildTrialBalanceTree(items, groups || [], cfg.sortBy),
    [items, groups, cfg.sortBy]
  );
  const [fallbackIdx, setFallbackIdx] = useState(0);
  const activeIdx = selectedIndex !== undefined ? selectedIndex : fallbackIdx;
  const handleSelectIdx = (idx: number) => {
    if (onSelectIndex) onSelectIndex(idx);
    else setFallbackIdx(idx);
  };
  const ledgerMarking = useRowMarking(
    sortedLedgers,
    { getKey: (i) => i.ledgerId, getDebitPaise: (i) => i.closingDrPaise || 0, getCreditPaise: (i) => i.closingCrPaise || 0 },
    handleSelectIdx,
  );

  const expandAll = forceExpandAll ?? cfg.isDetailed;
  const visibleGroupRows = useMemo(
    () => flattenTrialBalanceTree(treeRoots, expandedGroups, expandAll),
    [treeRoots, expandedGroups, expandAll]
  );

  const labelColSpan = cfg.viewMode === 'ledger' ? 2 : 1;
  const openingDiffSigned = totals.totalOpeningDrPaise - totals.totalOpeningCrPaise;
  const closingDiffSigned = totals.totalClosingDrPaise - totals.totalClosingCrPaise;
  const hasOpeningDiffOnly =
    showOpeningDiffRow && openingDiffSigned !== 0 && closingDiffSigned === openingDiffSigned;
  const diffOpDr = hasOpeningDiffOnly && openingDiffSigned < 0 ? Math.abs(openingDiffSigned) : 0;
  const diffOpCr = hasOpeningDiffOnly && openingDiffSigned > 0 ? Math.abs(openingDiffSigned) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-surface border border-line rounded-xl overflow-hidden shadow-sm print:overflow-visible">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto print:overflow-visible">
        <table className="w-full text-left border-collapse text-xs tabular-nums">
          <TrialBalanceTableHead cfg={cfg} />

          {cfg.viewMode === 'ledger' ? (
            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={sortedLedgers}
              selectedIndex={selectedIndex}
              onSelectIndex={onSelectIndex}
              getKey={(item) => item.ledgerId}
              getText={(item) => item.ledgerName}
              onEnter={onDrillLedger}
              onSpace={(_item, idx) => ledgerMarking.toggleSpaceAt(idx)}
              onShiftSpace={(_item, idx) => ledgerMarking.markRangeTo(idx)}
              onCtrlSpace={() => ledgerMarking.toggleAllVisible()}
              onEsc={() => { if (!ledgerMarking.handleEscWithMarks()) onBack(); }}
              emptyMessage="No ledgers match the active filters."
              renderItem={(item, _idx, isSelected) => {
                const markSlot = ledgerMarking.markedMap.get(item.ledgerId);
                return (
                <tr
                  key={item.ledgerId}
                  onClick={() => onDrillLedger(item)}
                  className={`cursor-pointer transition ${
                    markSlot
                      ? TB_MARK_STYLES[markSlot]
                      : isSelected
                      ? 'bg-row-selected border-l-[3px] border-l-accent font-semibold text-fg'
                      : 'hover:bg-row-hover border-l-[3px] border-l-transparent'
                  }`}
                >
                  <td className="py-2 px-3 text-fg flex items-center gap-1.5">
                    {isSelected && <span className="text-accent font-bold">▶</span>}
                    <span>{tm(item.ledgerName)}</span>
                  </td>
                  <td className="py-2 px-2 text-fg-muted text-xs">{tm(item.groupName)}</td>
                  <TrialBalanceAmountCells
                    cfg={cfg}
                    opDr={item.openingType === 'Dr' ? item.openingPaise : 0}
                    opCr={item.openingType === 'Cr' ? item.openingPaise : 0}
                    dr={item.debitPaise}
                    cr={item.creditPaise}
                    clDr={item.closingDrPaise}
                    clCr={item.closingCrPaise}
                  />
                </tr>
                );
              }}
            />
          ) : (
            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={visibleGroupRows}
              selectedIndex={activeIdx}
              onSelectIndex={handleSelectIdx}
              getKey={(row) => row.key}
              getText={(row) => (row.kind === 'group' ? row.node.groupName : row.item.ledgerName)}
              onEnter={(row) =>
                row.kind === 'group' ? onToggleGroup(row.node.key) : onDrillLedger(row.item)
              }
              onSpace={(row) => { if (row.kind === 'group') onToggleGroup(row.node.key); else { const li = sortedLedgers.findIndex((x) => x.ledgerId === row.item.ledgerId); if (li >= 0) ledgerMarking.toggleSpaceAt(li); } }}
              onArrowRight={(row, idx) => {
                if (row.kind !== 'group') return;
                if (!row.isOpen) onToggleGroup(row.node.key);
                else if (row.node.children.length > 0 || row.node.ledgers.length > 0) {
                  handleSelectIdx(idx + 1);
                }
              }}
              onArrowLeft={(row) => {
                if (row.kind === 'group') {
                  if (row.isOpen) {
                    onToggleGroup(row.node.key);
                  } else if (row.parentKey) {
                    const pIdx = visibleGroupRows.findIndex((r) => r.key === row.parentKey);
                    if (pIdx !== -1) handleSelectIdx(pIdx);
                  }
                } else {
                  const pIdx = visibleGroupRows.findIndex((r) => r.key === row.parentKey);
                  if (pIdx !== -1) handleSelectIdx(pIdx);
                }
              }}
              onEsc={onBack}
              emptyMessage="No groups or ledgers match the active filters."
              renderItem={(row, _idx, isSelected) => {
                if (row.kind === 'group') {
                  const { node, isOpen, depth } = row;
                  const isPrimary = depth === 0;
                  return (
                    <tr
                      key={row.key}
                      onClick={() => onToggleGroup(node.key)}
                      className={`cursor-pointer transition ${
                        isPrimary ? 'font-bold text-fg' : 'font-semibold text-fg'
                      } ${
                        isSelected
                          ? 'bg-accent-soft ring-1 ring-inset ring-accent'
                          : isPrimary
                          ? 'bg-surface hover:bg-surface-subtle'
                          : 'bg-surface/70 hover:bg-surface-subtle'
                      }`}
                    >
                      <td
                        style={{ paddingLeft: `${12 + depth * 20}px` }}
                        className="py-2 pr-3 flex items-center gap-1.5"
                      >
                        {isSelected && <span className="text-accent font-bold">▶</span>}
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5 text-accent shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                        )}
                        <span>{tm(node.groupName, node.localName || undefined)}</span>
                        <span className="text-[11px] text-fg-muted font-normal">({node.ledgerCount})</span>
                      </td>
                      <TrialBalanceAmountCells
                        cfg={cfg}
                        opDr={node.openingDrPaise}
                        opCr={node.openingCrPaise}
                        dr={node.debitPaise}
                        cr={node.creditPaise}
                        clDr={node.closingDrPaise}
                        clCr={node.closingCrPaise}
                      />
                    </tr>
                  );
                }
                const item = row.item;
                const markSlot = ledgerMarking.markedMap.get(item.ledgerId);
                return (
                  <tr
                    key={row.key}
                    onClick={() => onDrillLedger(item)}
                    className={`cursor-pointer transition ${
                      markSlot
                        ? TB_MARK_STYLES[markSlot]
                        : isSelected
                        ? 'bg-row-selected border-l-[3px] border-l-accent font-semibold text-fg'
                        : 'bg-surface-subtle/60 hover:bg-row-hover border-l-[3px] border-l-transparent text-fg-secondary'
                    }`}
                  >
                    <td
                      style={{ paddingLeft: `${26 + row.depth * 20}px` }}
                      className="py-1.5 pr-3 flex items-center gap-1.5"
                    >
                      {isSelected && <span className="text-accent font-bold">▶</span>}
                      <span>{tm(item.ledgerName)}</span>
                    </td>
                    <TrialBalanceAmountCells
                      cfg={cfg}
                      opDr={item.openingType === 'Dr' ? item.openingPaise : 0}
                      opCr={item.openingType === 'Cr' ? item.openingPaise : 0}
                      dr={item.debitPaise}
                      cr={item.creditPaise}
                      clDr={item.closingDrPaise}
                      clCr={item.closingCrPaise}
                      boldClosing={false}
                    />
                  </tr>
                );
              }}
            />
          )}

          <tfoot className="sticky bottom-0 z-10 bg-accent-soft">
            {hasOpeningDiffOnly && (
              <tr className="bg-surface border-t border-line italic text-xs text-warning">
                <td className="py-1.5 px-3 font-medium" colSpan={labelColSpan}>
                  {tr('Difference in opening balances')}
                </td>
                <TrialBalanceAmountCells
                  cfg={cfg}
                  opDr={diffOpDr}
                  opCr={diffOpCr}
                  dr={0}
                  cr={0}
                  clDr={diffOpDr}
                  clCr={diffOpCr}
                  boldClosing={false}
                />
              </tr>
            )}
            <tr className="bg-accent-soft border-t-2 border-accent font-bold text-xs text-fg">
              <td className="py-2.5 px-3 text-accent" colSpan={labelColSpan}>
                Grand Total
              </td>
              <TrialBalanceAmountCells
                cfg={cfg}
                opDr={totals.totalOpeningDrPaise + diffOpDr}
                opCr={totals.totalOpeningCrPaise + diffOpCr}
                dr={totals.totalDebitPaise}
                cr={totals.totalCreditPaise}
                clDr={totals.totalClosingDrPaise + diffOpDr}
                clCr={totals.totalClosingCrPaise + diffOpCr}
              />
            </tr>
          </tfoot>
        </table>
      </div>
      <SelectionTray
        summary={ledgerMarking.summary}
        activeSlot={ledgerMarking.activeSlot}
        onChangeSlot={ledgerMarking.setActiveSlot}
        onCopySummary={() => {
          const text = `Marked ${ledgerMarking.summary.count} TB ledgers | Dr: ${formatPaise(ledgerMarking.summary.debitPaise)} | Cr: ${formatPaise(ledgerMarking.summary.creditPaise)} | Net: ${formatPaise(ledgerMarking.summary.netDiffPaise)} ${ledgerMarking.summary.netSide}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked Trial Balance totals copied', detail: text });
        }}
        onClear={ledgerMarking.clearMarks}
      />
    </div>
  );
};
