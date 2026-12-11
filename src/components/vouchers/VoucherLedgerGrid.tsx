import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { formatPaise, paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { Plus, Trash2 } from 'lucide-react';
import { useGridNavigation } from '../../shortcuts/useGridNavigation';
import { LedgerPicker } from '../common/LedgerPicker';
import { useApp } from '../../context/AppContext';
import { pickerFieldFor } from '../../shared/ledgerPickerRules';
import { singleOppositeLedgerId } from './voucherEntryHelpers';
import { isBillWiseLedger } from './voucherExtrasHelpers';
import { autoBalanceLedgerRow, buildBalancedNewRow, computeGridTotals, flipEntrySideAt, insertEntryMaintainingDebitFirst } from './voucherGridHelpers';
import { ClassicGridDebitFirstBar } from './ClassicGridDebitFirstBar';
import { ClassicGridSideButton } from './ClassicGridSideButton';
import { computeDraftLedgerBalances } from './voucherCurBalance';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';
import { useAlterMaster } from '../masters/useAlterMaster';

interface VoucherLedgerGridProps {
  form: VoucherFormReturn;
  onOpenBillModal?: (entryIndex: number) => void;
  onOpenCostCentreModal?: (entryIndex: number) => void;
}

export const VoucherLedgerGrid: React.FC<VoucherLedgerGridProps> = ({
  form,
  onOpenBillModal,
  onOpenCostCentreModal
}) => {
  const {
    ledgers = [],
    activeType,
    openMasterModal,
    entries = [],
    setEntries,
    billReferences = [],
    costCentres = [],
    handleSave
  } = form;

  // Only the accounts this voucher type may use (Design D6.1). The rule table is
  // data in src/shared/ledgerPickerRules.ts, not scattered conditions.
  const { groups, pluginSettings, vouchers = [] } = useApp();
  const { tr } = useTranslation();
  const { alterLedger, modal: alterModal } = useAlterMaster();
  const useByTo = pluginSettings?.drCrLabelMode === 'ByTo';
  const curBalances = React.useMemo(
    () => computeDraftLedgerBalances(ledgers, vouchers, entries, form.editingVoucherId, form.voucherDate),
    [ledgers, vouchers, entries, form.editingVoucherId, form.voucherDate]
  );
  const manualSideIdsRef = React.useRef<Set<string>>(new Set());
  const markManualSide = (rowIdx: number) => {
    const rowId = entries[rowIdx]?.id;
    if (rowId) manualSideIdsRef.current.add(rowId);
  };
  const { totalDrPaise, totalCrPaise, diffPaise } = computeGridTotals(entries);

  const handleAddRow = () => {
    setEntries(insertEntryMaintainingDebitFirst(entries, buildBalancedNewRow(entries, '', '')));
  };

  const handleDeleteRow = (rowIndex: number) => {
    if (entries.length > 2) {
      setEntries(entries.filter((_, i) => i !== rowIndex));
    }
  };

  const handleInlineCreate = (rowIndex: number) => {
    openMasterModal('ledger', (newId, newName) => {
      const updated = [...entries];
      if (updated[rowIndex]) {
        updated[rowIndex].ledgerId = newId;
        updated[rowIndex].ledgerName = newName;
        setEntries(updated);
        // Advance to amount column
        focusCell(rowIndex, 2);
      }
    });
  };

  const { focusCell, handleCellKeyDown } = useGridNavigation({
    gridId: 'voucher_ledger_grid',
    rowCount: entries.length,
    colCount: 3, // 0: Type, 1: Ledger, 2: Amount
    onAddRow: handleAddRow,
    onDeleteRow: handleDeleteRow,
    onSave: () => handleSave(),
    onExitTop: () => document.getElementById('voucher-ref-input')?.focus(),
    onInlineCreate: (row) => handleInlineCreate(row),
    shouldCompleteOnLastCell: () => diffPaise === 0 && totalDrPaise > 0,
    onCompleteGrid: () => {
      const narrationEl = document.getElementById('voucher-narration-input') as HTMLInputElement | null;
      narrationEl?.focus();
      narrationEl?.select();
    }
  });

  return (
    <div className="bg-surface rounded-lg border border-line">
      <div className="bg-surface rounded-t-lg px-3 py-1.5 border-b border-line flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-fg">
          {tr('Classic Accounting Table (Dr / Cr)')}
        </span>
        <span className="text-[11px] text-fg-muted hidden sm:inline">
          {tr('Use Space or ↑↓ on By/To (or Ctrl+D on any row) to switch Dr/Cr')}
        </span>
        {!form.isDisplayMode && (
          <button type="button" tabIndex={-1} onClick={() => handleInlineCreate(entries.length - 1)} className="text-xs text-accent hover:underline font-medium shrink-0">
            + {tr('Alt+C New Ledger')}
          </button>
        )}
      </div>
      {!form.isDisplayMode && <ClassicGridDebitFirstBar entries={entries} onReorder={setEntries} />}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-line bg-app text-[11px] font-semibold text-fg-muted uppercase">
              <th className="py-1.5 px-3 w-20">{tr('By/To')}</th>
              <th className="py-1.5 px-3">{tr('Particulars (Ledger)')}</th>
              <th className="py-1.5 px-3 text-right w-36">{tr('Debit Amount (₹)')}</th>
              <th className="py-1.5 px-3 text-right w-36">{tr('Credit Amount (₹)')}</th>
              <th className="py-1.5 px-2 text-center w-20">{tr('Alloc')}</th>
              {!form.isDisplayMode && <th className="py-1.5 px-2 text-center w-10">{tr('Del')}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.map((entry, idx) => (
              <tr
                key={entry.id}
                className="hover:bg-surface"
                onKeyDown={(e) => {
                  if (e.ctrlKey && e.key.toLowerCase() === 'd') {
                    e.preventDefault();
                    e.stopPropagation();
                    const activeCol = (document.activeElement as HTMLElement | null)?.getAttribute('data-grid-col');
                    markManualSide(idx);
                    setEntries(flipEntrySideAt(entries, idx));
                    if (activeCol === '2') requestAnimationFrame(() => focusCell(idx, 2));
                  }
                }}
              >
                <td className="py-1.5 px-3">
                  <ClassicGridSideButton
                    rowIndex={idx}
                    side={entry.type}
                    useByTo={useByTo}
                    onFlip={() => {
                      markManualSide(idx);
                      setEntries(flipEntrySideAt(entries, idx));
                    }}
                    onSetSide={(nextSide) => {
                      markManualSide(idx);
                      const updated = [...entries];
                      updated[idx] = { ...updated[idx], type: nextSide };
                      setEntries(updated);
                    }}
                    onAdvanceToLedger={() => focusCell(idx, 1)}
                    onFallbackKeyDown={(e) => handleCellKeyDown(e, idx, 0)}
                  />
                </td>

                {/* Col 1: Ledger Searchable Select */}
                <td className="py-2 px-3">
                  <LedgerPicker
                    gridId="voucher_ledger_grid"
                    gridRow={idx}
                    gridCol={1}
                    voucherType={activeType}
                    field={pickerFieldFor(activeType, entry.type)}
                    ledgers={ledgers}
                    groups={groups}
                    otherSideLedgerId={singleOppositeLedgerId(entries, idx)}
                    keepIds={entry.ledgerId && activeType !== 'Contra' ? [entry.ledgerId] : []}
                    openOnFocus={!form.isDisplayMode}
                    value={entry.ledgerId}
                    onChange={(id) => {
                      if (id === entries[idx]?.ledgerId) return;
                      const updated = [...entries];
                      const led = ledgers.find((l) => l.id === id);
                      updated[idx].ledgerId = id;
                      updated[idx].ledgerName = led?.name || '';
                      setEntries(autoBalanceLedgerRow(updated, idx, manualSideIdsRef.current.has(updated[idx].id)));
                    }}
                    onEnter={() => focusCell(idx, 2)}
                    onEsc={() => focusCell(idx, 0)}
                    onBackspace={() => focusCell(idx, 0)}
                    onAltC={() => handleInlineCreate(idx)}
                    onAlter={alterLedger}
                    recentScope="voucher-line"
                  />
                  {entry.ledgerId && curBalances[entry.ledgerId] && (
                    <div className="text-[10px] font-mono text-fg-muted mt-0.5 pl-1 tabular-nums">
                      {tr('Cur Bal')}: <span className="font-semibold text-fg-secondary">{curBalances[entry.ledgerId]}</span>
                    </div>
                  )}
                </td>

                {/* Col 2: Amount (Debit or Credit handled uniformly) */}
                {(['Dr', 'Cr'] as const).map((side) => {
                  const isActive = entry.type === side;
                  return (
                    <td key={side} className="py-1.5 px-3 text-right">
                      <NumericTextInput
                        maxDecimals={2}
                        disabled={!isActive}
                        data-grid-id="voucher_ledger_grid"
                        data-grid-row={idx}
                        data-grid-col={isActive ? 2 : undefined}
                        value={isActive ? (entry.amountPaise ? paiseToRupees(entry.amountPaise) : '') : ''}
                        onKeyDown={(e) => {
                          if (isActive) handleCellKeyDown(e, idx, 2);
                        }}
                        onChange={(e) => {
                          const updated = [...entries];
                          updated[idx].amountPaise = rupeesToPaise(e.target.value);
                          setEntries(updated);
                        }}
                        placeholder={isActive ? '0.00' : '-'}
                        className={`w-full bg-app border border-line rounded px-2 py-1 text-right font-mono text-fg focus:outline-none focus:ring-1 focus:ring-accent ${!isActive ? 'opacity-30 cursor-not-allowed' : ''}`}
                      />
                    </td>
                  );
                })}

                {/* Col 3: Bill / Cost Centre Allocation */}
                <td className="py-2 px-2 text-center space-x-1">
                  {isBillWiseLedger(entry.ledgerId, ledgers, groups) && onOpenBillModal && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onOpenBillModal(idx)}
                      className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-app border border-accent text-accent font-bold"
                      title="Allocate Bill-by-Bill (New Ref / Agst Ref)"
                    >
                      Bills ({billReferences.filter((b) => !b.ledgerId || b.ledgerId === entry.ledgerId).length})
                    </button>
                  )}
                  {entry.ledgerId && entry.amountPaise > 0 && !isBillWiseLedger(entry.ledgerId, ledgers, groups) && onOpenCostCentreModal && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onOpenCostCentreModal(idx)}
                      className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-app border border-line text-fg-muted hover:text-accent hover:border-accent"
                      title="Allocate Cost Centres"
                    >
                      CC ({costCentres.filter((c) => c.entryIndex === idx).length})
                    </button>
                  )}
                </td>

                {/* Col 4: Delete */}
                {!form.isDisplayMode && (
                  <td className="py-2 px-2 text-center">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => handleDeleteRow(idx)}
                      className="text-danger hover:text-danger p-1"
                      title="Delete row (Alt+D)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-surface-subtle border-t-2 border-line text-xs font-mono font-bold tabular-nums">
              <td colSpan={2} className="py-2 px-3 text-fg-secondary">
                {diffPaise === 0 && totalDrPaise > 0 ? tr('Balanced Total (Dr = Cr)') : diffPaise !== 0 ? `${tr('Remaining Diff')}: ${formatPaise(Math.abs(diffPaise))}` : tr('Totals')}
              </td>
              <td className="py-2 px-3 text-right text-fg">{formatPaise(totalDrPaise)}</td>
              <td className="py-2 px-3 text-right text-fg">{formatPaise(totalCrPaise)}</td>
              <td colSpan={2}></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {!form.isDisplayMode && (
        <div className="px-3 py-1.5 bg-app rounded-b-lg border-t border-line flex items-center justify-between gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={handleAddRow}
            className="text-xs text-accent hover:underline flex items-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('Add Entry Line (or press Enter on last line)')}</span>
          </button>
          <span className="text-[11px] text-fg-muted">
            {tr('Press D/B for Dr, C/T for Cr')}
          </span>
        </div>
      )}
      {alterModal}
    </div>
  );
};
