import React from 'react';
import { useTranslation } from '../../i18n/LanguageContext';

interface ClassicGridSideButtonProps {
  rowIndex: number;
  side: 'Dr' | 'Cr';
  useByTo: boolean;
  onFlip: () => void;
  onSetSide: (next: 'Dr' | 'Cr') => void;
  onAdvanceToLedger: () => void;
  onFallbackKeyDown: (e: React.KeyboardEvent) => void;
}

/** Keyboard-first Debit/Credit toggle button replacing native <select> dropdowns in VoucherLedgerGrid. */
export const ClassicGridSideButton: React.FC<ClassicGridSideButtonProps> = ({
  rowIndex,
  side,
  useByTo,
  onFlip,
  onSetSide,
  onAdvanceToLedger,
  onFallbackKeyDown
}) => {
  const { tr } = useTranslation();

  return (
    <button
      type="button"
      data-grid-id="voucher_ledger_grid"
      data-grid-row={rowIndex}
      data-grid-col={0}
      data-side={side}
      onClick={onFlip}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          onFlip();
          return;
        }
        const k = e.key.toLowerCase();
        if (k === 'd' || k === 'b') {
          e.preventDefault();
          onSetSide('Dr');
          onAdvanceToLedger();
          return;
        }
        if (k === 'c' || k === 't') {
          e.preventDefault();
          onSetSide('Cr');
          onAdvanceToLedger();
          return;
        }
        onFallbackKeyDown(e);
      }}
      title={tr('Click or press Space / ↑ / ↓ / D / C (or Ctrl+D anywhere on row) to switch Dr / Cr')}
      className={`w-full text-center bg-app border border-line hover:border-accent rounded px-2 py-1 text-xs font-bold font-mono focus:outline-none focus:ring-1 focus:ring-accent transition ${
        side === 'Dr' ? 'text-success' : 'text-accent'
      }`}
    >
      {side === 'Dr' ? (useByTo ? 'By (Dr)' : 'Dr (By)') : useByTo ? 'To (Cr)' : 'Cr (To)'}
    </button>
  );
};
