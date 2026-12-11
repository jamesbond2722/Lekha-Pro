import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { Scale, ArrowUpRight, Clock, ArrowDownRight } from 'lucide-react';
import { AppView } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardReceivablesPayablesProps {
  receivablesPaise: number;
  payablesPaise: number;
  oldestOverdueHint: string;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardReceivablesPayables: React.FC<DashboardReceivablesPayablesProps> = ({
  receivablesPaise,
  payablesPaise,
  oldestOverdueHint,
  openTab
}) => {
  const { t } = useTranslation();
  const handleClick = () => {
    openTab('trialBalance', 'Trial Balance');
  };

  const netPositionPaise = receivablesPaise - payablesPaise;
  const isNetPositive = netPositionPaise >= 0;
  const hasBalances = receivablesPaise > 0 || payablesPaise > 0;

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
      className="group cursor-pointer bg-surface hover:bg-surface-subtle border border-line hover:border-accent shadow-sm hover:shadow-md focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent rounded-xl p-5 transition flex flex-col justify-between"
      title="Click or press Enter to view Trial Balance"
    >
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <Scale className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-fg">
              {t('dashReceivablesPayables')}
            </span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
        </div>

        <div className="grid grid-cols-2 gap-3 mt-3">
          <div className="bg-surface-subtle p-2.5 rounded-lg border border-line">
            <div className="flex items-center space-x-1 text-success text-xs font-medium">
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>{t('dashAmountToReceive')}</span>
            </div>
            <div className="text-base font-bold text-fg tabular-nums mt-1">
              {formatPaise(receivablesPaise)}
            </div>
          </div>

          <div className="bg-surface-subtle p-2.5 rounded-lg border border-line">
            <div className="flex items-center space-x-1 text-danger text-xs font-medium">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{t('dashAmountToPay')}</span>
            </div>
            <div className="text-base font-bold text-fg tabular-nums mt-1">
              {formatPaise(payablesPaise)}
            </div>
          </div>
        </div>

        <div
          className="mt-3 flex items-center space-x-1.5 px-2.5 py-1.5 bg-surface-subtle rounded-lg border border-line text-xs text-fg-muted"
          title={hasBalances ? oldestOverdueHint : undefined}
        >
          <Clock className="w-3.5 h-3.5 text-accent shrink-0" />
          <span className="truncate">
            {hasBalances ? oldestOverdueHint : t('dashNoEntriesYet')}
          </span>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-line text-xs flex items-center justify-between">
        <span className={hasBalances ? (isNetPositive ? 'text-success' : 'text-danger') : 'text-fg-muted'}>
          {hasBalances
            ? `Net: ${isNetPositive ? '+' : ''}${formatPaise(netPositionPaise)}`
            : t('dashNoPendingBalances')}
        </span>
        <span className="text-accent">{t('dashViewLedgers')}</span>
      </div>
    </div>
  );
};
