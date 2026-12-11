import React, { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { VoucherType } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import { comboFor } from '../../shortcuts/shortcutHints';
import { VoucherTypeSwitcherModal } from './VoucherTypeSwitcherModal';

export const VOUCHER_TYPES: VoucherType[] = [
  'Contra', 'Payment', 'Receipt', 'Journal', 'Sales', 'Purchase', 'Credit Note', 'Debit Note'
];

const TYPE_SHORTCUT_ID: Partial<Record<VoucherType, string>> = {
  Contra: 'f4_contra',
  Payment: 'f5_payment',
  Receipt: 'f6_receipt',
  Journal: 'f7_journal',
  Sales: 'f8_sales',
  Purchase: 'f9_purchase',
  'Debit Note': 'alt_f5_debit_note',
  'Credit Note': 'alt_f6_credit_note'
};

const CHALLAN_TYPES: VoucherType[] = [
  'Stock Journal', 'Delivery Note', 'Receipt Note', 'Rejections In', 'Rejections Out', 'Physical Stock'
];
const ORDER_TYPES: VoucherType[] = [
  'Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice'
];

interface VoucherTypeBarProps {
  activeType: VoucherType;
  onChangeType: (vt: VoucherType) => void;
}

/** Calm, unclustered voucher type bar with tooltip shortcut hints and arrow-key switching. */
export const VoucherTypeBar: React.FC<VoucherTypeBarProps> = ({ activeType, onChangeType }) => {
  const { tr } = useTranslation();
  const [otherOpen, setOtherOpen] = useState(false);
  const isOtherActive = !VOUCHER_TYPES.includes(activeType);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F10' && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if (document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        e.stopPropagation();
        setOtherOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return (
    <div
      className="bg-surface-subtle px-3 py-1 border-b border-line flex items-center justify-between gap-2 shrink-0 overflow-x-auto"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const idx = VOUCHER_TYPES.indexOf(activeType);
        if (idx < 0) return;
        e.preventDefault();
        const next = e.key === 'ArrowRight'
          ? VOUCHER_TYPES[(idx + 1) % VOUCHER_TYPES.length]
          : VOUCHER_TYPES[(idx - 1 + VOUCHER_TYPES.length) % VOUCHER_TYPES.length];
        onChangeType(next);
      }}
    >
      <div className="flex items-center gap-0.5 min-w-max">
        {VOUCHER_TYPES.map((vt) => {
          const hint = comboFor(TYPE_SHORTCUT_ID[vt] ?? '');
          return (
            <button
              key={vt}
              type="button"
              tabIndex={-1}
              title={hint ? `${tr(vt)} (${hint})` : tr(vt)}
              onClick={() => onChangeType(vt)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                activeType === vt ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg hover:bg-surface'
              }`}
            >
              {tr(vt)}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOtherOpen(true)}
          title="Switch to Stock Journal, Delivery Note, Sales Order, Memorandum, etc. (F10)"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold transition ${
            isOtherActive
              ? 'bg-accent text-accent-fg border-accent shadow-sm'
              : 'bg-surface border-line text-fg hover:border-accent hover:text-accent'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isOtherActive ? `${tr(activeType)} (F10)` : tr('F10: Other Vouchers')}</span>
        </button>
      </div>

      <VoucherTypeSwitcherModal
        isOpen={otherOpen}
        onClose={() => setOtherOpen(false)}
        onSelectType={(vt) => onChangeType(vt)}
      />
    </div>
  );
};
