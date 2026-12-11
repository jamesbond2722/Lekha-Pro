import React from 'react';
import { Calendar } from 'lucide-react';
import { DashboardPeriod } from './dashboardUtils';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardPeriodSelectorProps {
  period: DashboardPeriod;
  setPeriod: (period: DashboardPeriod) => void;
}

export const DashboardPeriodSelector: React.FC<DashboardPeriodSelectorProps> = ({
  period,
  setPeriod,
}) => {
  const { t } = useTranslation();
  const options: { id: DashboardPeriod; label: string }[] = [
    { id: 'month', label: t('dashThisMonth') },
    { id: 'quarter', label: t('dashThisQuarter') },
    { id: 'fy', label: t('dashThisFy') },
    { id: 'all', label: t('dashAllTime') },
  ];

  return (
    <div
      data-focus-zone="period-bar"
      className="flex items-center space-x-1.5 bg-app p-1 rounded-lg border border-line shrink-0 text-xs"
      role="region"
      aria-label="Period filter"
    >
      <div className="flex items-center space-x-1 pl-2 pr-1 text-fg-muted">
        <Calendar className="w-3.5 h-3.5 text-accent" />
        <span className="text-xs font-medium">{t('dashPeriod')}</span>
      </div>
      <div className="flex space-x-1">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            data-focus-item="true"
            onClick={() => setPeriod(opt.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setPeriod(opt.id);
              }
            }}
            tabIndex={0}
            className={`px-3 py-1 rounded text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-accent ${
              period === opt.id
                ? 'bg-accent text-accent-fg font-semibold'
                : 'text-fg-muted hover:text-fg hover:bg-surface'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};
