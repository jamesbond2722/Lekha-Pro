import React from 'react';
import { ChevronLeft, ChevronRight, Edit3, Eye, Printer } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { Keycap } from '../ui/Keycap';

interface VoucherViewHeaderProps {
  canPrint: boolean;
  onPrint: () => void;
  onAlter: () => void;
  onPrevVoucher: () => void;
  onNextVoucher: () => void;
}

/**
 * Phase P5 Read-Only Voucher Action Strip:
 * Clean Prev/Next stepping, Print, and one clear "Alter Voucher (Ctrl+E)" button.
 */
export const VoucherViewHeader: React.FC<VoucherViewHeaderProps> = ({
  canPrint,
  onPrint,
  onAlter,
  onPrevVoucher,
  onNextVoucher
}) => {
  const { tr } = useTranslation();

  return (
    <div className="bg-accent-soft border-b border-line px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-sm shrink-0">
      <div className="flex items-center gap-2 text-fg">
        <Eye className="w-4 h-4 text-accent shrink-0" />
        <span className="font-bold text-accent">{tr('Voucher Display (Read-Only)')}</span>
        <span className="text-xs text-fg-secondary hidden md:inline">
          {tr('Press Ctrl+E or click Alter Voucher to make changes.')}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevVoucher}
          title="Previous Voucher (PgUp)"
          className="h-8 px-2.5 rounded-md bg-surface border border-line hover:border-accent text-fg text-xs inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <Keycap keys="PgUp" />
        </button>

        <button
          type="button"
          onClick={onNextVoucher}
          title="Next Voucher (PgDn)"
          className="h-8 px-2.5 rounded-md bg-surface border border-line hover:border-accent text-fg text-xs inline-flex items-center gap-1"
        >
          <Keycap keys="PgDn" />
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {canPrint && (
          <button
            type="button"
            onClick={onPrint}
            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-md bg-surface border border-line hover:border-accent text-fg text-xs font-medium transition"
          >
            <Printer className="w-3.5 h-3.5 text-accent" />
            <span>{tr('Print')}</span>
          </button>
        )}

        <button
          id="voucher-alter-top-btn"
          type="button"
          onClick={onAlter}
          className="h-8 inline-flex items-center gap-1.5 px-3.5 rounded-md bg-accent text-accent-fg text-xs font-semibold hover:opacity-90 transition"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>{tr('Alter Voucher (Ctrl+E)')}</span>
        </button>
      </div>
    </div>
  );
};
