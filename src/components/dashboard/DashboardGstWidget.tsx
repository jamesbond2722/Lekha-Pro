import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { ShieldCheck, ArrowUpRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { AppView } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardGstWidgetProps {
  gstOutputPaise: number;
  gstInputPaise: number;
  netGstPayablePaise: number;
  periodLabel: string;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardGstWidget: React.FC<DashboardGstWidgetProps> = ({
  gstOutputPaise,
  gstInputPaise,
  netGstPayablePaise,
  periodLabel,
  openTab
}) => {
  const { t } = useTranslation();
  const handleClick = () => {
    openTab('gstHub', 'GST Returns');
  };

  const hasGstActivity = gstOutputPaise > 0 || gstInputPaise > 0;
  const isLiability = netGstPayablePaise > 0;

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
      title="Click or press Enter to view GST Returns"
    >
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <span className="text-sm font-semibold text-fg">{t('dashGstTitle')}</span>
              <span className="text-xs text-fg-muted ml-1.5">({periodLabel})</span>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
        </div>

        <div className="mt-3">
          <span className="text-xs text-fg-muted">
            {!hasGstActivity
              ? t('dashNoGstEntries')
              : isLiability
              ? t('dashNetTaxPayable')
              : t('dashGstItcAvailable')}
          </span>
          <div
            className={`text-2xl font-bold tabular-nums mt-0.5 ${
              !hasGstActivity ? 'text-fg' : isLiability ? 'text-danger' : 'text-success'
            }`}
          >
            {formatPaise(Math.abs(netGstPayablePaise))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-line text-xs">
          <div className="bg-app p-2 rounded-lg border border-line">
            <span className="text-fg-muted">{t('dashGstCollected')}</span>
            <div className="text-fg font-semibold tabular-nums mt-0.5">
              {formatPaise(gstOutputPaise)}
            </div>
          </div>
          <div className="bg-app p-2 rounded-lg border border-line">
            <span className="text-fg-muted">{t('dashGstPaid')}</span>
            <div className="text-fg font-semibold tabular-nums mt-0.5">
              {formatPaise(gstInputPaise)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-line text-xs flex items-center justify-between">
        <span className="flex items-center gap-1 text-fg-muted">
          {!hasGstActivity ? (
            <span>{t('dashNoGstEntries')}</span>
          ) : isLiability ? (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-warning" />
              <span>{t('dashNetTaxPayable')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              <span>{t('dashGstItcAvailable')}</span>
            </>
          )}
        </span>
        <span className="text-accent">{t('dashViewGstReturns')}</span>
      </div>
    </div>
  );
};
