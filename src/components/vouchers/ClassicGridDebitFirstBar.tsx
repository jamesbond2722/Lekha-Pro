import React from 'react';
import { ArrowUpDown } from 'lucide-react';
import type { VoucherEntry } from '../../types';
import { hasCreditBeforeDebit, sortEntriesDebitFirst } from './voucherGridHelpers';
import { useTranslation } from '../../i18n/LanguageContext';

interface ClassicGridDebitFirstBarProps {
  entries: VoucherEntry[];
  onReorder: (sorted: VoucherEntry[]) => void;
}

/**
 * Only appears when a Credit row precedes a Debit row, offering a 1-click Dr-first sort without visual clutter.
 */
export const ClassicGridDebitFirstBar: React.FC<ClassicGridDebitFirstBarProps> = ({
  entries,
  onReorder
}) => {
  const { tr } = useTranslation();
  if (!hasCreditBeforeDebit(entries)) return null;

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1 bg-surface-subtle border-b border-line text-[11px]">
      <span className="text-fg-secondary">
        {tr('Credit row appears above Debit row.')}
      </span>
      <button
        type="button"
        onClick={() => onReorder(sortEntriesDebitFirst(entries))}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-soft text-accent border border-accent/40 hover:bg-accent hover:text-accent-fg font-semibold transition"
        title={tr('Move all Debit (Dr) rows above Credit (Cr) rows')}
      >
        <ArrowUpDown className="w-3 h-3" />
        <span>{tr('Order Dr ↑ Cr ↓')}</span>
      </button>
    </div>
  );
};
