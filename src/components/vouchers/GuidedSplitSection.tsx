import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, X } from 'lucide-react';
import type { AccountGroup, Ledger, VoucherEntry, VoucherType } from '../../types';
import { LedgerPicker } from '../common/LedgerPicker';
import { pickerFieldFor } from '../../shared/ledgerPickerRules';
import { paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { isBillWiseLedger } from './voucherExtrasHelpers';
import { useTranslation } from '../../i18n/LanguageContext';
import { canStepBackOnBackspace } from '../../utils/formEnterFlow';
import { NumericTextInput } from '../common/inputs';
import { useAlterMaster } from '../masters/useAlterMaster';

interface GuidedSplitSectionProps {
  side: 'Dr' | 'Cr';
  title: string;
  placeholder: string;
  pickerId: string;
  recentScope: string;
  voucherType: VoucherType;
  rows: Array<{ entry: VoucherEntry; index: number }>;
  totalSidePaise: number;
  ledgers: Ledger[];
  groups: AccountGroup[];
  otherSideLedgerId?: string;
  preferCashBank?: boolean;
  useByTo?: boolean;
  onChangeLedger: (rowIndex: number, ledgerId: string) => void;
  onChangeAmountPaise: (rowIndex: number, paise: number) => void;
  onFlipRowSide: (rowIndex: number) => void;
  onAddSplitRow: () => void;
  onRemoveSplitRow: (rowIndex: number) => void;
  onAltC: (rowIndex: number) => void;
  onEnterLedger: (rowIdxInSide: number) => void;
  onEnterAmount: (rowIdxInSide: number) => void;
  onBackspaceFromRow?: (rowIdxInSide: number) => void;
  onOpenBillModal?: (entryIndex: number) => void;
  onOpenCostCentreModal?: (entryIndex: number) => void;
  curBalances?: Record<string, string>;
  isDisplayMode?: boolean;
}

/**
 * Clean, single-column multi-line Debit or Credit block.
 * Works identically for 1-to-1 fast entries and multi-line splits with full keyboard Dr/Cr flipping.
 */
export const GuidedSplitSection: React.FC<GuidedSplitSectionProps> = ({
  side,
  title,
  placeholder,
  pickerId,
  recentScope,
  voucherType,
  rows,
  ledgers,
  groups,
  otherSideLedgerId,
  preferCashBank = false,
  useByTo = false,
  onChangeLedger,
  onChangeAmountPaise,
  onFlipRowSide,
  onAddSplitRow,
  onRemoveSplitRow,
  onAltC,
  onEnterLedger,
  onEnterAmount,
  onBackspaceFromRow,
  onOpenBillModal,
  onOpenCostCentreModal,
  curBalances,
  isDisplayMode = false
}) => {
  const { tr } = useTranslation();
  const { alterLedger, modal: alterModal } = useAlterMaster();
  const isDebit = side === 'Dr';
  const sideText = useByTo ? (isDebit ? 'By (Dr)' : 'To (Cr)') : isDebit ? 'Dr (By)' : 'Cr (To)';

  return (
    <div
      data-guided-side={side}
      className={`bg-surface-subtle px-3 py-2.5 rounded-xl border border-line border-l-4 transition ${
        isDebit ? 'border-l-success' : 'border-l-accent'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {isDebit ? (
            <ArrowDownLeft className="w-3.5 h-3.5 text-success shrink-0" />
          ) : (
            <ArrowUpRight className="w-3.5 h-3.5 text-accent shrink-0" />
          )}
          <span className="text-xs font-semibold text-fg truncate">{tr(title)}</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
              isDebit ? 'bg-[var(--success-soft)] text-success' : 'bg-accent-soft text-accent'
            }`}
          >
            {tr(isDebit ? 'Debit (Dr)' : 'Credit (Cr)')}
          </span>
        </div>

        {!isDisplayMode && (
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddSplitRow}
            className="text-[11px] px-2 py-0.5 rounded-md bg-surface border border-line hover:border-accent text-fg-secondary hover:text-accent font-medium inline-flex items-center gap-0.5 transition"
            title={tr(isDebit ? 'Add another Debit account to split amount (Alt+=)' : 'Add another Credit account to split amount (Alt+=)')}
          >
            <Plus className="w-3 h-3" />
            <span>{tr(isDebit ? 'Add Debit' : 'Add Credit')}</span>
          </button>
          <button
            type="button"
            onClick={() => onAltC(rows[rows.length - 1]?.index ?? 0)}
            className="text-[11px] text-accent hover:underline font-medium"
          >
            + {tr('Alt+C New Ledger')}
          </button>
        </div>
        )}
      </div>

      <div className="space-y-1.5">
        {rows.map(({ entry, index }, pos) => (
          <div
            key={entry.id}
            className="flex items-center gap-2"
            onKeyDown={(e) => {
              if (e.ctrlKey && e.key.toLowerCase() === 'd') {
                e.preventDefault();
                e.stopPropagation();
                onFlipRowSide(index);
              }
            }}
          >
            <button
              id={`${pickerId}-side-${pos}`}
              type="button"
              onClick={() => onFlipRowSide(index)}
              onKeyDown={(e) => {
                const k = e.key.toLowerCase();
                if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  e.stopPropagation();
                  onFlipRowSide(index);
                } else if ((isDebit && (k === 'c' || k === 't')) || (!isDebit && (k === 'd' || k === 'b'))) {
                  e.preventDefault();
                  e.stopPropagation();
                  onFlipRowSide(index);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  document.getElementById(pos === 0 ? pickerId : `${pickerId}-${pos}`)?.focus();
                } else if (e.key === 'Backspace' && onBackspaceFromRow) {
                  e.preventDefault();
                  e.stopPropagation();
                  onBackspaceFromRow(pos);
                }
              }}
              title={tr('Click or press Space / ↑ / ↓ / D / C (or Ctrl+D) to switch between Debit and Credit')}
              aria-label={`Row ${pos + 1} side ${entry.type}, switch Debit or Credit`}
              className={`px-2 py-1 rounded border text-[11px] font-bold font-mono shrink-0 transition focus:outline-none focus:ring-1 focus:ring-accent ${
                isDebit
                  ? 'bg-surface border-success/40 text-success hover:bg-[var(--success-soft)]'
                  : 'bg-surface border-accent/40 text-accent hover:bg-accent-soft'
              }`}
            >
              {sideText}
            </button>

            <div className="flex-1 min-w-0">
              <LedgerPicker
                id={pos === 0 ? pickerId : `${pickerId}-${pos}`}
                voucherType={voucherType}
                field={pickerFieldFor(voucherType, side)}
                ledgers={ledgers}
                groups={groups}
                value={entry.ledgerId}
                otherSideLedgerId={rows.length === 1 ? otherSideLedgerId : undefined}
                preferCashBank={preferCashBank}
                onChange={(id) => onChangeLedger(index, id)}
                onEnter={() => onEnterLedger(pos)}
                onBackspace={() => document.getElementById(`${pickerId}-side-${pos}`)?.focus()}
                onAltC={() => onAltC(index)}
                onAlter={alterLedger}
                placeholder={tr(placeholder)}
                recentScope={recentScope}
              />
              {entry.ledgerId && curBalances?.[entry.ledgerId] && (
                <div className="text-[10px] font-mono text-fg-muted mt-0.5 pl-1 tabular-nums">
                  {tr('Cur Bal')}: <span className="font-semibold text-fg-secondary">{curBalances[entry.ledgerId]}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative w-32 sm:w-36">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-fg-muted font-mono">₹</span>
                <NumericTextInput
                  id={`${pickerId}-amt-${pos}`}
                  maxDecimals={2}
                  aria-label={pos === 0 ? `${title} Amount` : `${title} Amount ${pos + 1}`}
                  placeholder="0.00"
                  value={entry.amountPaise ? String(paiseToRupees(entry.amountPaise)) : ''}
                  onChange={(e) => onChangeAmountPaise(index, rupeesToPaise(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                      e.preventDefault();
                      const amtInputs = Array.from(
                        document.querySelectorAll<HTMLInputElement>('[id^="voucher-guided-debit-amt-"], [id^="voucher-guided-credit-amt-"]')
                      );
                      const curIdx = amtInputs.indexOf(e.currentTarget);
                      if (e.key === 'ArrowDown' && curIdx >= 0 && curIdx + 1 < amtInputs.length) {
                        amtInputs[curIdx + 1]?.focus();
                      } else if (e.key === 'ArrowUp' && curIdx > 0) {
                        amtInputs[curIdx - 1]?.focus();
                      }
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      onEnterAmount(pos);
                    } else if (e.key === 'Backspace' && canStepBackOnBackspace(e.currentTarget)) {
                      e.preventDefault();
                      document.getElementById(pos === 0 ? pickerId : `${pickerId}-${pos}`)?.focus();
                    }
                  }}
                  className="w-full bg-surface border border-line rounded px-2 py-1 pl-5 text-right text-xs font-bold tabular-nums text-fg focus:outline-none focus:border-accent"
                />
              </div>

              {onOpenBillModal && isBillWiseLedger(entry.ledgerId, ledgers, groups) && (
                <button
                  type="button"
                  onClick={() => onOpenBillModal(index)}
                  className="px-2 py-1 rounded bg-surface border border-accent text-accent text-[11px] font-semibold"
                >
                  {tr('Bill-wise')}
                </button>
              )}
              {onOpenCostCentreModal && entry.amountPaise > 0 && !isBillWiseLedger(entry.ledgerId, ledgers, groups) && (
                <button
                  type="button"
                  onClick={() => onOpenCostCentreModal(index)}
                  className="px-2 py-1 rounded bg-surface border border-line text-fg text-[11px]"
                >
                  CC
                </button>
              )}
              {!isDisplayMode && rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveSplitRow(index)}
                  aria-label="Remove split line"
                  className="p-1 text-danger hover:bg-app rounded"
                  title={tr('Remove line')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {alterModal}
    </div>
  );
};
