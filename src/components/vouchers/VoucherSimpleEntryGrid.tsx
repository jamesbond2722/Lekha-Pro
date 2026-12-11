import React, { useMemo } from 'react';
import { ArrowDown, Plus, Sparkles } from 'lucide-react';
import { LedgerPicker } from '../common/LedgerPicker';
import { pickerFieldFor } from '../../shared/ledgerPickerRules';
import { SimpleEntryLineRow } from './SimpleEntryLineRow';
import { useAlterMaster } from '../masters/useAlterMaster';
import { formatPaise, generateId, paiseToRupees } from '../../utils/formatters';
import { sortEntriesDebitFirst } from './voucherGridHelpers';
import { computeDraftLedgerBalances } from './voucherCurBalance';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import type { VoucherFormReturn } from './useVoucherForm';
import type { VoucherEntry } from '../../types';

interface VoucherSimpleEntryGridProps {
  form: VoucherFormReturn;
  onOpenBillModal?: (entryIndex: number) => void;
  onOpenCostCentreModal?: (entryIndex: number) => void;
}

/** Checks if entries can be cleanly displayed in Tally Single-Entry (1 Cash/Bank header account + opposite rows). */
export function supportsSimpleSingleEntry(activeType: string, entries: VoucherEntry[]): boolean {
  if (activeType !== 'Payment' && activeType !== 'Receipt' && activeType !== 'Contra') return false;
  if (entries.length <= 2) return true;
  const headerSide: 'Dr' | 'Cr' = activeType === 'Receipt' ? 'Dr' : 'Cr';
  const headerRows = entries.filter((e) => e.type === headerSide);
  return headerRows.length <= 1;
}

export const VoucherSimpleEntryGrid: React.FC<VoucherSimpleEntryGridProps> = ({
  form,
  onOpenBillModal,
  onOpenCostCentreModal
}) => {
  const { tr } = useTranslation();
  const { groups = [], vouchers = [] } = useApp();
  const { alterLedger, modal: alterModal } = useAlterMaster();
  const {
    activeType,
    ledgers = [],
    entries = [],
    setEntries,
    givingLedgerId,
    setGivingLedgerId,
    receivingLedgerId,
    setReceivingLedgerId,
    setVisualAmountRupees,
    openMasterModal
  } = form;

  const headerSide: 'Dr' | 'Cr' = activeType === 'Receipt' ? 'Dr' : 'Cr';
  const lineSide: 'Dr' | 'Cr' = headerSide === 'Dr' ? 'Cr' : 'Dr';

  const curBalances = useMemo(
    () => computeDraftLedgerBalances(ledgers, vouchers, entries, form.editingVoucherId, form.voucherDate),
    [ledgers, vouchers, entries, form.editingVoucherId, form.voucherDate]
  );

  const headerEntry = entries.find((e) => e.type === headerSide) || {
    id: generateId('simp_hdr'),
    ledgerId: activeType === 'Receipt' ? receivingLedgerId : givingLedgerId,
    ledgerName: '',
    type: headerSide,
    amountPaise: 0
  };

  const lineEntries: VoucherEntry[] = useMemo(() => {
    const found = entries.filter((e) => e.type === lineSide);
    if (found.length > 0) return found;
    return [
      {
        id: generateId('simp_ln'),
        ledgerId: activeType === 'Receipt' ? givingLedgerId : receivingLedgerId,
        ledgerName: '',
        type: lineSide,
        amountPaise: 0
      }
    ];
  }, [entries, lineSide, activeType, givingLedgerId, receivingLedgerId]);

  const totalPaise = lineEntries.reduce((s, l) => s + (l.amountPaise || 0), 0);

  const commitSimple = (nextHeaderId: string, nextHeaderName: string, nextLines: VoucherEntry[]) => {
    const sum = nextLines.reduce((s, l) => s + (l.amountPaise || 0), 0);
    const hdrRow: VoucherEntry = {
      id: headerEntry.id || generateId('simp_hdr'),
      ledgerId: nextHeaderId,
      ledgerName: nextHeaderName,
      type: headerSide,
      amountPaise: sum
    };
    const sorted = sortEntriesDebitFirst([...nextLines, hdrRow]);
    setEntries?.(sorted);
    if (headerSide === 'Cr') {
      setGivingLedgerId?.(nextHeaderId);
      if (nextLines[0]?.ledgerId) setReceivingLedgerId?.(nextLines[0].ledgerId);
    } else {
      setReceivingLedgerId?.(nextHeaderId);
      if (nextLines[0]?.ledgerId) setGivingLedgerId?.(nextLines[0].ledgerId);
    }
    if (sum > 0) setVisualAmountRupees?.(String(paiseToRupees(sum)));
  };

  const labels =
    activeType === 'Payment'
      ? {
          title: 'Simple Payment',
          hint: 'Pick the Cash/Bank you paid from, then enter who or what you paid',
          accountLabel: 'Paid From (Cash / Bank Account)',
          accountPh: 'Select Cash or Bank account...',
          lineLabel: 'Paid To (Party / Expense)',
          linePh: 'Search party, vendor, or expense...'
        }
      : activeType === 'Receipt'
        ? {
            title: 'Simple Receipt',
            hint: 'Pick where the money came in, then enter from whom',
            accountLabel: 'Received Into (Cash / Bank Account)',
            accountPh: 'Select Cash or Bank account...',
            lineLabel: 'Received From (Customer / Income)',
            linePh: 'Search customer or income...'
          }
        : {
            title: 'Simple Cash / Bank Transfer',
            hint: 'Move money cleanly between Cash & Bank accounts',
            accountLabel: 'From Account (Cash / Bank)',
            accountPh: 'Select source Cash or Bank...',
            lineLabel: 'To Account (Cash / Bank)',
            linePh: 'Select destination Cash or Bank...'
          };

  const selectedHdrLedger = ledgers.find((l) => l.id === headerEntry.ledgerId);
  const hdrName = headerEntry.ledgerName || selectedHdrLedger?.name || '';

  return (
    <div className="bg-surface p-3 rounded-xl border border-line shadow-sm space-y-3" data-testid="simple-entry-grid">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-line">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-fg">
          <span className="p-1 rounded-lg bg-accent-soft text-accent">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <span>{tr(labels.title)}</span>
          <span className="text-[11px] font-normal text-fg-muted hidden md:inline">· {tr(labels.hint)}</span>
        </div>
        <div className="text-xs font-bold tabular-nums text-fg">
          {tr('Total')}: <span className="font-mono text-accent">{formatPaise(totalPaise)}</span>
        </div>
      </div>

      {/* Step 1: Single Cash / Bank Account Header (Tally Single-Entry Style) */}
      <div className="bg-surface-subtle px-3 py-2.5 rounded-xl border border-line border-l-4 border-l-accent space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="voucher-simple-account" className="text-xs font-semibold text-fg">
            {tr(labels.accountLabel)}
          </label>
          {headerEntry.ledgerId && curBalances[headerEntry.ledgerId] && (
            <span className="text-[11px] text-fg-muted font-mono tabular-nums">
              {tr('Balance')}: <strong className="text-fg">{curBalances[headerEntry.ledgerId]}</strong>
            </span>
          )}
        </div>
        <LedgerPicker
          id="voucher-simple-account"
          voucherType={activeType}
          field={pickerFieldFor(activeType, headerEntry.type)}
          ledgers={ledgers}
          groups={groups}
          value={headerEntry.ledgerId}
          preferCashBank={true}
          placeholder={tr(labels.accountPh)}
          recentScope={`simple-hdr-${activeType}`}
          onChange={(id) => {
            const led = ledgers.find((l) => l.id === id);
            commitSimple(id, led?.name || '', lineEntries);
          }}
          onEnter={() => document.getElementById('voucher-simple-line-0')?.focus()}
          onBackspace={() => document.getElementById('voucher-ref-input')?.focus()}
          onAltC={() =>
            openMasterModal('ledger', (newId, newName) => commitSimple(newId, newName, lineEntries))
          }
          onAlter={alterLedger}
        />
      </div>

      <div className="flex justify-center">
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-fg-muted bg-surface-subtle border border-line px-2.5 py-0.5 rounded-full">
          <ArrowDown className="w-2.5 h-2.5 text-accent" />
          <span>{tr(labels.lineLabel)}</span>
        </span>
      </div>

      {/* Step 2: Particulars | Amount Rows */}
      <div className="bg-surface-subtle px-3 py-2.5 rounded-xl border border-line space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-fg">{tr(labels.lineLabel)}</span>
          {!form.isDisplayMode && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = [
                  ...lineEntries,
                  { id: generateId('simp_ln'), ledgerId: '', ledgerName: '', type: lineSide, amountPaise: 0 }
                ];
                commitSimple(headerEntry.ledgerId, hdrName, next);
                setTimeout(() => document.getElementById(`voucher-simple-line-${next.length - 1}`)?.focus(), 10);
              }}
              className="text-[11px] px-2 py-0.5 rounded-md bg-surface border border-line hover:border-accent text-fg-secondary hover:text-accent font-medium inline-flex items-center gap-0.5 transition"
            >
              <Plus className="w-3 h-3" />
              <span>{tr('Add Line')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openMasterModal('ledger', (newId, newName) => {
                  const targetIdx = lineEntries.findIndex((l) => !l.ledgerId);
                  const idx = targetIdx >= 0 ? targetIdx : lineEntries.length - 1;
                  const next = lineEntries.map((l, i) => (i === idx ? { ...l, ledgerId: newId, ledgerName: newName } : l));
                  commitSimple(headerEntry.ledgerId, hdrName, next);
                })
              }
              className="text-[11px] text-accent hover:underline font-medium"
            >
              + {tr('Alt+C New Ledger')}
            </button>
          </div>
          )}
        </div>

        <div className="space-y-1.5">
          {lineEntries.map((row, pos) => {
            const fullIdx = entries.findIndex((e) => e.id === row.id);
            const resolvedIdx = fullIdx >= 0 ? fullIdx : pos;
            return (
              <SimpleEntryLineRow
                key={row.id}
                row={row}
                pos={pos}
                resolvedIdx={resolvedIdx}
                totalLines={lineEntries.length}
                totalEntriesCount={entries.length}
                headerLedgerId={headerEntry.ledgerId}
                activeType={activeType}
                lineLabel={labels.lineLabel}
                linePlaceholder={labels.linePh}
                ledgers={ledgers}
                groups={groups}
                curBalances={curBalances}
                onChangeLedger={(id) => {
                  const led = ledgers.find((l) => l.id === id);
                  const next = lineEntries.map((l, i) => (i === pos ? { ...l, ledgerId: id, ledgerName: led?.name || '' } : l));
                  commitSimple(headerEntry.ledgerId, hdrName, next);
                }}
                onChangeAmount={(paise) => {
                  const next = lineEntries.map((l, i) => (i === pos ? { ...l, amountPaise: paise } : l));
                  commitSimple(headerEntry.ledgerId, hdrName, next);
                }}
                onAddLine={() => {
                  const next = [...lineEntries, { id: generateId('simp_ln'), ledgerId: '', ledgerName: '', type: lineSide, amountPaise: 0 }];
                  commitSimple(headerEntry.ledgerId, hdrName, next);
                  setTimeout(() => document.getElementById(`voucher-simple-line-${next.length - 1}`)?.focus(), 10);
                }}
                onRemove={() => {
                  const next = lineEntries.filter((_, i) => i !== pos);
                  commitSimple(headerEntry.ledgerId, hdrName, next);
                }}
                onAltC={() =>
                  openMasterModal('ledger', (newId, newName) => {
                    const next = lineEntries.map((l, i) => (i === pos ? { ...l, ledgerId: newId, ledgerName: newName } : l));
                    commitSimple(headerEntry.ledgerId, hdrName, next);
                  })
                }
                onOpenBillModal={onOpenBillModal}
                onOpenCostCentreModal={onOpenCostCentreModal}
                onAlter={alterLedger}
                isDisplayMode={Boolean(form.isDisplayMode)}
              />
            );
          })}
        </div>
      </div>
      {alterModal}
    </div>
  );
};
