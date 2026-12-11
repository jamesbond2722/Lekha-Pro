import React from 'react';
import { Ledger } from '../../types';
import { formatPaise } from '../../utils/formatters';
import { Landmark, ArrowUpRight } from 'lucide-react';
import { AppView } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import type { LedgerBalance } from '../../services/accounting';

interface DashboardCashBankWidgetProps {
  totalLiquidPaise: number;
  bankAndCashLedgers: Ledger[];
  ledgerBalances?: Record<string, LedgerBalance>;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardCashBankWidget: React.FC<DashboardCashBankWidgetProps> = ({
  totalLiquidPaise,
  bankAndCashLedgers,
  ledgerBalances,
  openTab,
}) => {
  const { t } = useTranslation();
  const handleClick = () => {
    openTab('trialBalance', 'Trial Balance');
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-focus-item="true"
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      className="group cursor-pointer bg-surface hover:bg-surface-subtle border border-line hover:border-accent focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent rounded-lg p-4 transition flex flex-col justify-between h-full"
      title="Click or press Enter to view Trial Balance"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-md bg-accent-soft text-accent">
              <Landmark className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-fg">{t('dashCashBankTitle')}</span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
        </div>

        <div className="mt-3">
          <span className="text-xs text-fg-muted">{t('dashTotalCashBank')}</span>
          <div className="text-2xl font-bold text-fg lp-num mt-0.5">
            {formatPaise(totalLiquidPaise)}
          </div>
        </div>

        <div className="mt-3 space-y-1.5 pt-2 border-t border-line">
          {bankAndCashLedgers.length === 0 ? (
            <div className="text-xs text-fg-muted">No cash or bank ledgers yet.</div>
          ) : (
            bankAndCashLedgers.slice(0, 3).map((l) => {
              const bal = ledgerBalances?.[l.id];
              const displayBal = bal
                ? `${formatPaise(bal.closingBalancePaise)} ${bal.closingType}`
                : `${formatPaise(l.openingBalancePaise)} ${l.openingBalanceType}`;
              return (
                <div key={l.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted truncate min-w-0 flex-1" title={l.name}>
                    {l.name}
                  </span>
                  <span className="text-fg font-medium lp-num shrink-0 whitespace-nowrap">
                    {displayBal}
                  </span>
                </div>
              );
            })
          )}
          {bankAndCashLedgers.length > 3 && (
            <div className="text-xs text-accent">+{bankAndCashLedgers.length - 3} more accounts</div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-2 border-t border-line text-xs text-accent flex items-center justify-between">
        <span>{t('dashViewTrialBalance')}</span>
        <span>Enter</span>
      </div>
    </div>
  );
};
