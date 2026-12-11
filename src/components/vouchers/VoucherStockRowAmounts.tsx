import React from 'react';
import type { StockEntry } from '../../types';
import { formatPaise, paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { NumericTextInput } from '../common/inputs';

interface VoucherStockRowAmountsProps {
  idx: number;
  se: StockEntry;
  isInterState: boolean;
  isDisplayMode: boolean;
  showTaxBreakupColumns: boolean;
  gstSelectCell: React.ReactNode;
  onUpdate: (idx: number, updates: Partial<StockEntry>) => void;
}

export const VoucherStockRowAmounts: React.FC<VoucherStockRowAmountsProps> = ({
  idx,
  se,
  isInterState,
  isDisplayMode,
  showTaxBreakupColumns,
  gstSelectCell,
  onUpdate
}) => {
  const canEditDirectAmount = !isDisplayMode && (se.qtyMilli || 0) === 0;

  const amountCell = canEditDirectAmount ? (
    <td className="py-1 px-2 text-right">
      <NumericTextInput
        maxDecimals={2}
        aria-label="Direct Amount"
        value={paiseToRupees(se.amountPaise || 0)}
        onChange={(e) => {
          const enteredPaise = rupeesToPaise(e.target.value);
          onUpdate(idx, { qty: 0, qtyMilli: 0, ratePaise: 0, amountPaise: enteredPaise });
        }}
        className="w-24 bg-app border border-line rounded px-1.5 py-0.5 text-right font-mono font-bold text-fg focus:outline-none focus:ring-1 focus:ring-accent"
      />
    </td>
  ) : (
    <td className="py-1 px-2 text-right font-mono font-bold text-fg">
      {formatPaise(se.amountPaise, false)}
    </td>
  );

  if (showTaxBreakupColumns) {
    return (
      <>
        {amountCell}
        {gstSelectCell}
        {isInterState ? (
          <td className="py-1 px-2 text-right font-mono text-accent">{formatPaise(se.igstPaise, false)}</td>
        ) : (
          <>
            <td className="py-1 px-2 text-right font-mono text-success">{formatPaise(se.cgstPaise, false)}</td>
            <td className="py-1 px-2 text-right font-mono text-success">{formatPaise(se.sgstPaise, false)}</td>
          </>
        )}
        <td className="py-1 px-2 text-right font-mono font-bold text-fg">{formatPaise(se.totalPaise, false)}</td>
      </>
    );
  }

  return (
    <>
      {gstSelectCell}
      {amountCell}
    </>
  );
};
