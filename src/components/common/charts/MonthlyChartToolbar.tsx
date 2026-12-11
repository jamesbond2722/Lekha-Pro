import React from 'react';
import { BarChart3, Download, TrendingUp } from 'lucide-react';

export type ChartMode = 'bar' | 'line';
export type SeriesFilter = 'both' | 'dr' | 'cr' | 'net';

interface MonthlyChartToolbarProps {
  title: string;
  debitLabel: string;
  creditLabel: string;
  mode: ChartMode;
  series: SeriesFilter;
  hasClosing: boolean;
  hasPriorYear: boolean;
  showPriorYear: boolean;
  onChangeMode: (next: ChartMode) => void;
  onChangeSeries: (next: SeriesFilter) => void;
  onTogglePriorYear: () => void;
  onSavePng: () => void;
}

export const MonthlyChartToolbar: React.FC<MonthlyChartToolbarProps> = ({
  title,
  debitLabel,
  creditLabel,
  mode,
  series,
  hasClosing,
  hasPriorYear,
  showPriorYear,
  onChangeMode,
  onChangeSeries,
  onTogglePriorYear,
  onSavePng
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex items-center gap-3">
      <span className="text-sm font-semibold text-fg">{title}</span>
      <div className="flex items-center gap-2 text-xs text-fg-muted">
        {(series === 'both' || series === 'dr') && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--debit)' }} />
            {debitLabel}
          </span>
        )}
        {(series === 'both' || series === 'cr') && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--credit)' }} />
            {creditLabel}
          </span>
        )}
        {series === 'net' && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--chart-3)' }} />
            Net Movement
          </span>
        )}
        {hasClosing && series === 'both' && (
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5" style={{ backgroundColor: 'var(--chart-3)' }} />
            Closing
          </span>
        )}
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-1.5 text-xs lp-no-print">
      {(['both', 'dr', 'cr', 'net'] as SeriesFilter[]).map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onChangeSeries(s)}
          className={`px-2 py-0.5 rounded border transition ${
            series === s
              ? 'bg-accent text-accent-fg border-accent font-semibold'
              : 'bg-app text-fg-secondary border-line hover:text-fg'
          }`}
        >
          {s === 'both' ? 'Dr & Cr' : s === 'dr' ? 'Dr' : s === 'cr' ? 'Cr' : 'Net'}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChangeMode(mode === 'bar' ? 'line' : 'bar')}
        className="px-2 py-0.5 rounded border border-line bg-app text-fg-secondary hover:text-fg inline-flex items-center gap-1"
        title="Switch between Bar and Line chart"
      >
        {mode === 'bar' ? <TrendingUp className="w-3.5 h-3.5" /> : <BarChart3 className="w-3.5 h-3.5" />}
        <span>{mode === 'bar' ? 'Line' : 'Bar'}</span>
      </button>
      {hasPriorYear && (
        <button
          type="button"
          onClick={onTogglePriorYear}
          className={`px-2 py-0.5 rounded border transition ${
            showPriorYear
              ? 'bg-accent-soft text-accent border-accent font-semibold'
              : 'bg-app text-fg-secondary border-line'
          }`}
        >
          Last Year
        </button>
      )}
      <button
        type="button"
        onClick={onSavePng}
        className="px-2 py-0.5 rounded border border-line bg-app text-fg-secondary hover:text-fg inline-flex items-center gap-1"
        title="Save chart as PNG image"
      >
        <Download className="w-3.5 h-3.5" />
        <span>PNG</span>
      </button>
    </div>
  </div>
);
