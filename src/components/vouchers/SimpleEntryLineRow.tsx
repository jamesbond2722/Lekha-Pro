import React from 'react';
import { X } from 'lucide-react';
import { LedgerPicker } from '../common/LedgerPicker';
import { pickerFieldFor } from '../../shared/ledgerPickerRules';
import { paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { canStepBackOnBackspace } from '../../utils/formEnterFlow';
import { isBillWiseLedger } from './voucherExtrasHelpers';
import { useTranslation } from '../../i18n/LanguageContext';
import type { AccountGroup, Ledger, VoucherEntry } from '../../types';
import { NumericTextInput } from '../common/inputs';

interface SimpleEntryLineRowProps {
  row: VoucherEntry;
  pos: number;
  resolvedIdx: number;
  totalLines: number;
  totalEntriesCount: number;
  headerLedgerId: string;
  activeType: string;
  lineLabel: string;
  linePlaceholder: string;
  ledgers: Ledger[];
  groups: AccountGroup[];
  curBalances: Record<string, string>;
  onChangeLedger: (ledgerId: string) => void;
  onChangeAmount: (paise: number) => void;
  onRemove: () => void;
  onAddLine?: () => void;
  onAltC: () => void;
  onAlter?: (id: string) => void;
  onOpenBillModal?: (entryIndex: number) => void;
  onOpenCostCentreModal?: (entryIndex: number) => void;
  isDisplayMode?: boolean;
}

/** Single particulars + amount line inside Tally-style Single-Entry Payment / Receipt / Contra. */
export const SimpleEntryLineRow: React.FC<SimpleEntryLineRowProps> = ({
  row,
  pos,
  resolvedIdx,
  totalLines,
  totalEntriesCount,
  headerLedgerId,
  activeType,
  lineLabel,
  linePlaceholder,
  ledgers,
  groups,
  curBalances,
  onChangeLedger,
  onChangeAmount,
  onRemove,
  onAddLine,
  onAltC,
  onAlter,
  onOpenBillModal,
  onOpenCostCentreModal,
  isDisplayMode = false
}) => {
  const { tr } = useTranslation();

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <LedgerPicker
          id={`voucher-simple-line-${pos}`}
          voucherType={activeType}
          field={pickerFieldFor(activeType, row.type)}
          ledgers={ledgers}
          groups={groups}
          value={row.ledgerId}
          otherSideLedgerId={headerLedgerId || undefined}
          preferCashBank={activeType === 'Contra'}
          placeholder={tr(linePlaceholder)}
          recentScope={`simple-line-${activeType}`}
          openOnFocus={!isDisplayMode}
          onChange={onChangeLedger}
          onEnter={() => document.getElementById(`voucher-simple-amt-${pos}`)?.focus()}
          onBackspace={() => {
            if (pos > 0) document.getElementById(`voucher-simple-amt-${pos - 1}`)?.focus();
            else document.getElementById('voucher-simple-account')?.focus();
          }}
          onAltC={onAltC}
          onAlter={onAlter}
        />
        {row.ledgerId && curBalances[row.ledgerId] && (
          <div className="text-[10px] text-fg-muted font-mono tabular-nums mt-0.5 pl-1">
            {tr('Bal')}: <strong className="text-fg-secondary">{curBalances[row.ledgerId]}</strong>
          </div>
        )}
      </div>

      <div className="w-36 shrink-0">
        <NumericTextInput
          id={`voucher-simple-amt-${pos}`}
          maxDecimals={2}
          placeholder="Amount ₹"
          aria-label={`${lineLabel} amount ${pos + 1}`}
          value={row.amountPaise > 0 ? paiseToRupees(row.amountPaise) : ''}
          onChange={(e) => onChangeAmount(rupeesToPaise(e.target.value))}
          onKeyDown={(e) => {
            if (((e.key === '+' || e.code === 'NumpadAdd') || (e.key === 'Enter' && e.altKey)) && onAddLine) {
              e.preventDefault();
              onAddLine();
              return;
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (pos < totalLines - 1) {
                document.getElementById(`voucher-simple-line-${pos + 1}`)?.focus();
              } else {
                document.getElementById('voucher-narration-input')?.focus();
              }
            } else if (e.key === 'Backspace' && canStepBackOnBackspace(e.currentTarget)) {
              e.preventDefault();
              document.getElementById(`voucher-simple-line-${pos}`)?.focus();
            }
          }}
          className="w-full bg-surface border border-line focus:border-accent rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-right text-fg tabular-nums focus:outline-none"
        />
      </div>

      {row.ledgerId && isBillWiseLedger(row.ledgerId, ledgers, groups) && onOpenBillModal && (
        <button
          type="button"
          onClick={() => onOpenBillModal(resolvedIdx)}
          className="px-2 py-1 rounded bg-surface border border-line hover:border-accent text-[11px] font-semibold text-accent shrink-0"
        >
          {tr('Bills')}
        </button>
      )}

      {row.ledgerId && onOpenCostCentreModal && totalEntriesCount >= 2 && (
        <button
          type="button"
          onClick={() => onOpenCostCentreModal(resolvedIdx)}
          className="px-2 py-1 rounded bg-surface border border-line hover:border-accent text-[11px] font-semibold text-fg-secondary shrink-0"
        >
          {tr('CC')}
        </button>
      )}

      {!isDisplayMode && totalLines > 1 && (
        <button
          type="button"
          aria-label="Remove line"
          onClick={onRemove}
          className="p-1 text-danger hover:bg-surface rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
