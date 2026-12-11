import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Ledger, StockItem } from '../../types';
import { formatPaise } from '../../utils/formatters';

interface OpeningBalanceBannerProps {
  ledgers: Ledger[];
  stockItems?: StockItem[];
}

/**
 * Summarises ledger Opening Debit vs Opening Credit (and Stock Opening Value)
 * so any Opening Balance Difference is immediately clear before leaving Masters.
 */
export const OpeningBalanceBanner: React.FC<OpeningBalanceBannerProps> = ({ ledgers, stockItems = [] }) => {
  let totalDrPaise = 0;
  let totalCrPaise = 0;
  let hasLedgerStockInHand = false;

  for (const ledger of ledgers) {
    const amt = ledger.openingBalancePaise || 0;
    if (amt <= 0) continue;
    if (ledger.openingBalanceType === 'Cr') totalCrPaise += amt;
    else totalDrPaise += amt;
    if (/stock[-\s]*in[-\s]*hand/i.test(ledger.name)) {
      hasLedgerStockInHand = true;
    }
  }

  let stockOpeningPaise = 0;
  for (const item of stockItems) {
    stockOpeningPaise += item.openingValuePaise || 0;
  }

  const ledgerDiffPaise = totalDrPaise - totalCrPaise;
  const combinedDiffPaise = ledgerDiffPaise + (hasLedgerStockInHand ? 0 : stockOpeningPaise);
  const isLedgerBalanced = ledgerDiffPaise === 0;
  const isBalancedWithStock = !isLedgerBalanced && stockOpeningPaise > 0 && combinedDiffPaise === 0;
  const isBalanced = isLedgerBalanced || isBalancedWithStock;
  const shownDiffPaise = !hasLedgerStockInHand && stockOpeningPaise > 0 ? combinedDiffPaise : ledgerDiffPaise;

  return (
    <div
      role="status"
      className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 text-xs ${
        isBalanced
          ? 'bg-surface border-line text-fg'
          : 'bg-surface border-warning text-fg'
      }`}
    >
      <div className="flex items-center space-x-2">
        {isBalanced ? (
          <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
        )}
        <span className="font-semibold">
          {isLedgerBalanced
            ? 'Opening balances tally (Dr = Cr)'
            : isBalancedWithStock
              ? `Opening balances tally (including Stock Opening of ${formatPaise(stockOpeningPaise)})`
              : `Opening balance difference: ${formatPaise(Math.abs(shownDiffPaise))} ${
                  shownDiffPaise > 0 ? 'excess Dr' : 'excess Cr'
                }`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-fg-muted">
        <span>
          Opening Dr: <strong className="text-fg">{formatPaise(totalDrPaise)}</strong>
        </span>
        {stockOpeningPaise > 0 && !hasLedgerStockInHand && (
          <span>
            Opening Stock: <strong className="text-fg">{formatPaise(stockOpeningPaise)}</strong>
          </span>
        )}
        <span>
          Opening Cr: <strong className="text-fg">{formatPaise(totalCrPaise)}</strong>
        </span>
      </div>
    </div>
  );
};
