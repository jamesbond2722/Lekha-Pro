import React from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  Filter,
  Printer,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { formatDateToDisplay, SCALE_UNIT_LABELS, type ReportScaleFactor } from '../../utils/formatters';
import { SegmentedControl } from '../ui/SegmentedControl';
import { PopoverMenu, type PopoverMenuItem } from '../ui/PopoverMenu';
import { Keycap } from '../ui/Keycap';
import { useTranslation } from '../../i18n/LanguageContext';

export interface ReportToolbarProps {
  title: string;
  subtitle?: string;
  breadcrumb?: string[];
  companyName?: string;
  gstin?: string;
  icon?: React.ReactNode;
  fromDate?: string;
  toDate: string;
  onBack: () => void;
  onChangePeriod: () => void;
  viewMode?: 'vouchers' | 'monthly';
  onChangeViewMode?: (mode: 'vouchers' | 'monthly') => void;
  isDetailed?: boolean;
  onToggleDetailed?: (detailed: boolean) => void;
  dateSortOrder?: 'date_asc' | 'date_desc';
  onChangeDateSortOrder?: (order: 'date_asc' | 'date_desc') => void;
  scale?: ReportScaleFactor;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  activeFilterCount?: number;
  onOpenMultiFilter?: () => void;
  onOpenF12?: () => void;
  exportItems?: PopoverMenuItem[];
  onPrint?: () => void;
  filterSummary?: string;
  statusBanner?: React.ReactNode;
}

/**
 * Phase 3A Standardised Report & Register Toolbar (V2):
 * Provides uniform Period, Vouchers/Monthly, Summary/Detailed, Search,
 * visible Filter shortcut (Alt+F12), Columns (F12), single Export menu (Alt+E),
 * and Print (Alt+P) across all registers and financial statements.
 */
export const ReportToolbar: React.FC<ReportToolbarProps> = ({
  title,
  subtitle,
  breadcrumb,
  companyName,
  gstin,
  icon,
  fromDate,
  toDate,
  onBack,
  onChangePeriod,
  viewMode,
  onChangeViewMode,
  isDetailed,
  onToggleDetailed,
  dateSortOrder,
  onChangeDateSortOrder,
  scale,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  activeFilterCount = 0,
  onOpenMultiFilter,
  onOpenF12,
  exportItems = [],
  onPrint,
  filterSummary,
  statusBanner,
}) => {
  const { t, tr } = useTranslation();
  const periodLabel = fromDate
    ? `${formatDateToDisplay(fromDate)} ${tr('to')} ${formatDateToDisplay(toDate)}`
    : `${tr('As on')} ${formatDateToDisplay(toDate)}`;

  return (
    <header className="shrink-0 bg-surface border-b border-line px-4 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            title="Back (Esc)"
            className="print:hidden p-1.5 rounded-md bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg transition shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            {breadcrumb && breadcrumb.length > 0 && (
              <div className="text-2xs text-fg-muted truncate leading-tight">
                {breadcrumb.map((c) => tr(c)).join(' › ')}
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              {icon}
              <h1 className="text-base font-bold text-fg truncate">{tr(title)}</h1>
              {scale && scale !== 'actual' && (
                <span className="text-2xs text-warning border border-warning/40 px-2 py-0.5 rounded bg-surface-subtle font-semibold">
                  {SCALE_UNIT_LABELS[scale]}
                </span>
              )}
              {subtitle && (
                <span className="print:hidden text-xs text-fg-muted truncate hidden sm:inline">
                  · {tr(subtitle)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="print:hidden flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onChangePeriod}
            title={`${companyName || ''}${gstin ? ` · ${gstin}` : ''} · Change Period (Ctrl+F2)`}
            className="h-8 flex items-center gap-1.5 px-2.5 rounded-md border border-line bg-surface-subtle hover:border-accent text-fg transition lp-num shrink-0"
          >
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <span className="font-medium">{periodLabel}</span>
            <Keycap keys="Ctrl+F2" revealOnAlt />
          </button>

          {viewMode && onChangeViewMode && (
            <SegmentedControl
              ariaLabel="Register view mode"
              value={viewMode}
              onChange={onChangeViewMode}
              options={[
                { value: 'vouchers', label: tr('Vouchers') },
                { value: 'monthly', label: tr('Monthly') },
              ]}
            />
          )}

          {dateSortOrder && onChangeDateSortOrder && (
            <SegmentedControl
              ariaLabel="Date sort order"
              value={dateSortOrder}
              onChange={onChangeDateSortOrder}
              options={[
                { value: 'date_asc', label: tr('Oldest') },
                { value: 'date_desc', label: tr('Newest') },
              ]}
            />
          )}

          {typeof isDetailed === 'boolean' && onToggleDetailed && (
            <SegmentedControl
              ariaLabel="Detail level"
              value={isDetailed ? 'detailed' : 'summary'}
              onChange={(next) => onToggleDetailed(next === 'detailed')}
              options={[
                { value: 'summary', label: t('repSummary') },
                { value: 'detailed', label: t('repDetailed') },
              ]}
            />
          )}

          {onSearchChange && (
            <div className="relative w-44 md:w-52">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-fg-muted" />
              <input
                type="text"
                aria-label="Filter report entries"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={tr(searchPlaceholder || 'Search... (Ctrl+F)')}
                className="h-8 w-full bg-surface-subtle border border-line focus:border-accent rounded-md pl-8 pr-2.5 text-xs text-fg focus:outline-none"
              />
            </div>
          )}

          {onOpenMultiFilter && (
            <button
              type="button"
              onClick={onOpenMultiFilter}
              title="Multi-Criteria & Range Filter (Alt+F12)"
              className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md border font-medium transition ${
                activeFilterCount > 0
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : 'bg-surface-subtle border-line text-fg hover:bg-app hover:border-accent'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>
                {t('repFilters')}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
              <Keycap keys="Alt+F12" />
            </button>
          )}

          {onOpenF12 && (
            <button
              type="button"
              onClick={onOpenF12}
              title="Configure Report Display Columns & Scale (F12)"
              className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md border border-line bg-surface-subtle hover:bg-app hover:border-accent text-accent font-semibold transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{tr('Columns')}</span>
              <Keycap keys="F12" />
            </button>
          )}

          {exportItems.length > 0 && (
            <PopoverMenu label="Export" shortcut="Alt+E" items={exportItems} />
          )}

          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              title="Print Report (Alt+P)"
              className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md border border-line bg-surface-subtle hover:bg-app hover:border-accent text-fg font-medium transition"
            >
              <Printer className="w-3.5 h-3.5 text-accent" />
              <span>{t('repPrint')}</span>
              <Keycap keys="Alt+P" revealOnAlt />
            </button>
          )}
        </div>
      </div>

      {statusBanner && (
        <div className="print:hidden pt-1.5 border-t border-line/60">{statusBanner}</div>
      )}

      <div className="hidden print:block text-2xs text-fg-secondary border-t border-line/60 pt-1">
        <span className="font-semibold text-fg">{companyName || 'Company'}</span>
        {gstin ? <span> · GSTIN: {gstin}</span> : null}
        <span> · {periodLabel}</span>
        {filterSummary ? <span> · Filters: {filterSummary}</span> : null}
      </div>
    </header>
  );
};
