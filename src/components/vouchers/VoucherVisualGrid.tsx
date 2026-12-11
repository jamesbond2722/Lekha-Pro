import React from 'react';
import { Sparkles, ArrowDown } from 'lucide-react';
import { VoucherFormReturn } from './useVoucherForm';
import { useApp } from '../../context/AppContext';
import { formatPaise, generateId, paiseToRupees } from '../../utils/formatters';
import { getGuidedDebitCreditCopy } from './voucherGuidedCopy';
import { sortEntriesDebitFirst } from './voucherGridHelpers';
import { GuidedSplitSection } from './GuidedSplitSection';
import { computeDraftLedgerBalances } from './voucherCurBalance';
import { useTranslation } from '../../i18n/LanguageContext';
import type { VoucherEntry } from '../../types';

interface VoucherVisualGridProps {
  form: VoucherFormReturn;
  onOpenBillModal?: (entryIndex: number) => void;
  onOpenCostCentreModal?: (entryIndex: number) => void;
}

export const VoucherVisualGrid: React.FC<VoucherVisualGridProps> = ({
  form,
  onOpenBillModal,
  onOpenCostCentreModal
}) => {
  const {
    ledgers = [],
    activeType,
    openMasterModal,
    givingLedgerId,
    setGivingLedgerId,
    receivingLedgerId,
    setReceivingLedgerId,
    visualAmountRupees,
    setVisualAmountRupees,
    entries = [],
    setEntries
  } = form;

  const { groups = [], pluginSettings, vouchers = [] } = useApp();
  const { tr } = useTranslation();
  const useByTo = pluginSettings?.drCrLabelMode === 'ByTo';
  const curBalances = React.useMemo(
    () => computeDraftLedgerBalances(ledgers, vouchers, entries, form.editingVoucherId, form.voucherDate),
    [ledgers, vouchers, entries, form.editingVoucherId, form.voucherDate]
  );

  const copy = getGuidedDebitCreditCopy(activeType);
  const recLed = ledgers.find((l) => l.id === receivingLedgerId);
  const givLed = ledgers.find((l) => l.id === givingLedgerId);

  const effectiveEntries: VoucherEntry[] =
    entries.length >= 2
      ? entries
      : [
          {
            id: entries[0]?.id || 'guided_dr_0',
            ledgerId: entries[0]?.ledgerId || receivingLedgerId || '',
            ledgerName: entries[0]?.ledgerName || recLed?.name || '',
            type: 'Dr',
            amountPaise: entries[0]?.amountPaise || 0
          },
          {
            id: entries[1]?.id || 'guided_cr_0',
            ledgerId: entries[1]?.ledgerId || givingLedgerId || '',
            ledgerName: entries[1]?.ledgerName || givLed?.name || '',
            type: 'Cr',
            amountPaise: entries[1]?.amountPaise || 0
          }
        ];

  const indexedDr = effectiveEntries
    .map((entry, index) => ({ entry, index }))
    .filter((x) => x.entry.type === 'Dr');
  const indexedCr = effectiveEntries
    .map((entry, index) => ({ entry, index }))
    .filter((x) => x.entry.type === 'Cr');

  const safeDrRows =
    indexedDr.length > 0
      ? indexedDr
      : [{ entry: { id: 'guided_dr_0', ledgerId: '', ledgerName: '', type: 'Dr' as const, amountPaise: 0 }, index: 0 }];
  const safeCrRows =
    indexedCr.length > 0
      ? indexedCr
      : [{ entry: { id: 'guided_cr_0', ledgerId: '', ledgerName: '', type: 'Cr' as const, amountPaise: 0 }, index: safeDrRows.length }];

  const totalDr = safeDrRows.reduce((s, r) => s + (r.entry.amountPaise || 0), 0);
  const totalCr = safeCrRows.reduce((s, r) => s + (r.entry.amountPaise || 0), 0);

  const commitEntries = (next: VoucherEntry[]) => {
    const sorted = sortEntriesDebitFirst(next);
    setEntries?.(sorted);
    const firstDr = sorted.find((e) => e.type === 'Dr');
    const firstCr = sorted.find((e) => e.type === 'Cr');
    if (firstDr) setReceivingLedgerId?.(firstDr.ledgerId);
    if (firstCr) setGivingLedgerId?.(firstCr.ledgerId);
    const drSum = sorted.filter((e) => e.type === 'Dr').reduce((s, e) => s + (e.amountPaise || 0), 0);
    if (drSum > 0) setVisualAmountRupees?.(String(paiseToRupees(drSum)));
  };

  const handleChangeLedger = (side: 'Dr' | 'Cr', rowIdx: number, id: string, overrideName?: string) => {
    const led = ledgers.find((l) => l.id === id);
    const ledgerName = overrideName || led?.name || '';
    if (!setEntries && form.syncVisualToEntries) {
      if (side === 'Dr') {
        setReceivingLedgerId?.(id);
        form.syncVisualToEntries(visualAmountRupees || '0', givingLedgerId, id, undefined, overrideName);
      } else {
        setGivingLedgerId?.(id);
        form.syncVisualToEntries(visualAmountRupees || '0', id, receivingLedgerId, overrideName);
      }
      return;
    }
    const updated = effectiveEntries.map((e, i) => (i === rowIdx ? { ...e, ledgerId: id, ledgerName } : e));

    // When picking a blank Credit row in a balanced or single-Dr entry, automatically pre-fill remaining gap
    const picked = updated[rowIdx];
    if (picked && picked.amountPaise === 0) {
      const otherSideTotal = updated
        .filter((e) => e.type !== side)
        .reduce((s, e) => s + (e.amountPaise || 0), 0);
      const sameSideTotal = updated
        .filter((e, i) => e.type === side && i !== rowIdx)
        .reduce((s, e) => s + (e.amountPaise || 0), 0);
      const remaining = Math.max(0, otherSideTotal - sameSideTotal);
      if (remaining > 0) updated[rowIdx] = { ...picked, amountPaise: remaining };
    }
    commitEntries(updated);
  };

  const handleChangeAmount = (side: 'Dr' | 'Cr', rowIdx: number, paise: number) => {
    const prevDr = effectiveEntries.filter((e) => e.type === 'Dr').reduce((s, e) => s + (e.amountPaise || 0), 0);
    const next = effectiveEntries.map((e, i) => (i === rowIdx ? { ...e, amountPaise: paise } : e));

    // In 1-to-1 Debit->Credit entry, keep the lone Credit row synced smoothly until user splits/customizes Cr
    if (side === 'Dr' && indexedDr.length === 1 && indexedCr.length === 1) {
      const crIdx = indexedCr[0].index;
      const crAmt = effectiveEntries[crIdx]?.amountPaise || 0;
      if (crAmt === 0 || crAmt === prevDr) {
        next[crIdx] = { ...next[crIdx], amountPaise: paise };
      }
    }
    commitEntries(next);
  };

  const handleFlipRowSide = (rowIdx: number) => {
    const target = effectiveEntries[rowIdx];
    if (!target) return;
    const flipped = effectiveEntries.map((e, i) =>
      i === rowIdx ? { ...e, type: e.type === 'Dr' ? ('Cr' as const) : ('Dr' as const) } : e
    );
    commitEntries(flipped);
  };

  const handleAddSplit = (side: 'Dr' | 'Cr') => {
    const gap = side === 'Cr' ? Math.max(0, totalDr - totalCr) : Math.max(0, totalCr - totalDr);
    const newRow: VoucherEntry = {
      id: generateId('ve'),
      ledgerId: '',
      ledgerName: '',
      type: side,
      amountPaise: gap
    };
    commitEntries([...effectiveEntries, newRow]);
    const targetPos = side === 'Dr' ? safeDrRows.length : safeCrRows.length;
    const focusId = `${side === 'Dr' ? 'voucher-guided-debit' : 'voucher-guided-credit'}-${targetPos}`;
    setTimeout(() => document.getElementById(focusId)?.focus(), 10);
  };

  const handleRemoveSplit = (rowIdx: number) => {
    commitEntries(effectiveEntries.filter((_, i) => i !== rowIdx));
  };

  const handleEnterFromAmount = (side: 'Dr' | 'Cr', pos: number) => {
    if (side === 'Dr') {
      if (pos < safeDrRows.length - 1) {
        document.getElementById(`voucher-guided-debit-${pos + 1}`)?.focus();
      } else {
        document.getElementById('voucher-guided-credit')?.focus();
      }
      return;
    }

    if (pos < safeCrRows.length - 1) {
      document.getElementById(`voucher-guided-credit-${pos + 1}`)?.focus();
      return;
    }

    // Smart auto-split on Enter: if balanced -> Narration; if unbalanced -> add missing row automatically
    if (totalDr > 0 && totalCr === totalDr) {
      document.getElementById('voucher-narration-input')?.focus();
    } else if (totalDr > totalCr) {
      handleAddSplit('Cr');
    } else if (totalCr > totalDr) {
      handleAddSplit('Dr');
    } else {
      document.getElementById('voucher-narration-input')?.focus();
    }
  };

  const singleOtherCr = indexedCr.length === 1 ? indexedCr[0].entry.ledgerId : givingLedgerId;
  const singleOtherDr = indexedDr.length === 1 ? indexedDr[0].entry.ledgerId : receivingLedgerId;

  return (
    <div className="bg-surface p-3 rounded-xl border border-line shadow-sm space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-line">
        <div className="text-xs sm:text-sm font-semibold text-fg flex items-center gap-2">
          <span className="p-1 rounded-lg bg-accent-soft text-accent">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <span>{tr(copy.header)}</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-fg-muted tabular-nums">
          <span className="hidden md:inline">{tr('Ctrl+D on any row switches Dr/Cr · Enter splits if unbalanced')}</span>
          <span className="font-semibold text-fg">
            {totalDr > 0 || totalCr > 0
              ? `Dr ${formatPaise(totalDr)} • Cr ${formatPaise(totalCr)}`
              : tr('Debit (Dr) on top · Credit (Cr) below')}
          </span>
        </div>
      </div>

      {/* Step 1 (ALWAYS ON TOP): Debit (Dr) Section */}
      <GuidedSplitSection
        side="Dr"
        title={copy.debitTitle}
        placeholder={copy.debitPlaceholder}
        pickerId="voucher-guided-debit"
        recentScope="guided-receiving"
        voucherType={activeType}
        rows={safeDrRows}
        totalSidePaise={totalDr}
        ledgers={ledgers}
        groups={groups}
        otherSideLedgerId={singleOtherCr}
        preferCashBank={copy.debitRole === 'bankOrCash'}
        useByTo={useByTo}
        onChangeLedger={(idx, id) => handleChangeLedger('Dr', idx, id)}
        onChangeAmountPaise={(idx, paise) => handleChangeAmount('Dr', idx, paise)}
        onFlipRowSide={handleFlipRowSide}
        onAddSplitRow={() => handleAddSplit('Dr')}
        onRemoveSplitRow={handleRemoveSplit}
        onAltC={(idx) =>
          openMasterModal('ledger', (newId, newName) => handleChangeLedger('Dr', idx, newId, newName))
        }
        onEnterLedger={(pos) => document.getElementById(`voucher-guided-debit-amt-${pos}`)?.focus()}
        onEnterAmount={(pos) => handleEnterFromAmount('Dr', pos)}
        onBackspaceFromRow={(pos) => {
          if (pos > 0) document.getElementById(`voucher-guided-debit-amt-${pos - 1}`)?.focus();
          else document.getElementById('voucher-ref-input')?.focus();
        }}
        onOpenBillModal={onOpenBillModal} onOpenCostCentreModal={onOpenCostCentreModal}
        curBalances={curBalances} isDisplayMode={Boolean(form.isDisplayMode)} />

      <div className="flex items-center justify-center">
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-fg-muted bg-surface-subtle border border-line px-2.5 py-0.5 rounded-full">
          <ArrowDown className="w-2.5 h-2.5 text-accent" />
          <span>{tr('To Credit Account (Cr)')}</span>
        </span>
      </div>

      {/* Step 2 (ALWAYS BELOW): Credit (Cr) Section */}
      <GuidedSplitSection
        side="Cr"
        title={copy.creditTitle}
        placeholder={copy.creditPlaceholder}
        pickerId="voucher-guided-credit"
        recentScope="guided-giving"
        voucherType={activeType}
        rows={safeCrRows}
        totalSidePaise={totalCr}
        ledgers={ledgers}
        groups={groups}
        otherSideLedgerId={singleOtherDr}
        preferCashBank={copy.creditRole === 'bankOrCash'}
        useByTo={useByTo}
        onChangeLedger={(idx, id) => handleChangeLedger('Cr', idx, id)}
        onChangeAmountPaise={(idx, paise) => handleChangeAmount('Cr', idx, paise)}
        onFlipRowSide={handleFlipRowSide}
        onAddSplitRow={() => handleAddSplit('Cr')}
        onRemoveSplitRow={handleRemoveSplit}
        onAltC={(idx) =>
          openMasterModal('ledger', (newId, newName) => handleChangeLedger('Cr', idx, newId, newName))
        }
        onEnterLedger={(pos) => document.getElementById(`voucher-guided-credit-amt-${pos}`)?.focus()}
        onEnterAmount={(pos) => handleEnterFromAmount('Cr', pos)}
        onBackspaceFromRow={(pos) => {
          if (pos > 0) document.getElementById(`voucher-guided-credit-amt-${pos - 1}`)?.focus();
          else document.getElementById(`voucher-guided-debit-amt-${Math.max(0, safeDrRows.length - 1)}`)?.focus();
        }}
        onOpenBillModal={onOpenBillModal} onOpenCostCentreModal={onOpenCostCentreModal}
        curBalances={curBalances} isDisplayMode={Boolean(form.isDisplayMode)} />
    </div>
  );
};
