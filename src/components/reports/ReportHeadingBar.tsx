import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Layers,
  Printer,
  Search,
  SlidersHorizontal
} from 'lucide-react';
import { formatDateToDisplay, SCALE_UNIT_LABELS, type ReportScaleFactor } from '../../utils/formatters';
import { triggerCustomExportCapture } from '../../utils/customExportEngine';
import { useTranslation } from '../../i18n/LanguageContext';

export interface ExtraControl {
  label: string;
  onClick: () => void;
  active?: boolean;
  title?: string;
}

export interface ReportHeadingBarProps {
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
  isDetailed?: boolean;
  onToggleDetailed?: () => void;
  scale?: ReportScaleFactor;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  activeFilterCount?: number;
  onOpenMultiFilter?: () => void;
  onOpenF12?: () => void;
  onExportCsv?: () => void;
  onPrint?: () => void;
  filterSummary?: string;
  extraControls?: ExtraControl[];
  statusBanner?: React.ReactNode;
}

export const ReportHeadingBar: React.FC<ReportHeadingBarProps> = ({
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
  isDetailed,
  onToggleDetailed,
  scale,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  activeFilterCount = 0,
  onOpenMultiFilter,
  onOpenF12,
  onExportCsv,
  onPrint,
  filterSummary,
  extraControls = [],
  statusBanner
}) => {
  const { t, tr } = useTranslation();
  const [exportOpen, setExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) setExportOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [exportOpen]);
  const periodLabel = fromDate
    ? `${formatDateToDisplay(fromDate)} ${tr('to')} ${formatDateToDisplay(toDate)}`
    : `${tr('As on')} ${formatDateToDisplay(toDate)}`;

  const handleCustomExport = React.useCallback(() => {
    if (!onExportCsv) return;
    triggerCustomExportCapture(
      {
        reportKey: title,
        title: tr(title),
        companyName,
        gstin,
        periodLabel,
        filterSummary,
        onPrint
      },
      onExportCsv
    );
  }, [onExportCsv, title, tr, companyName, gstin, periodLabel, filterSummary, onPrint]);

  useEffect(() => {
    if (!onExportCsv) return;
    const handler = () => handleCustomExport();
    window.addEventListener('lekhapro_export', handler);
    return () => window.removeEventListener('lekhapro_export', handler);
  }, [onExportCsv, handleCustomExport]);

  return (
    <div className="shrink-0 bg-surface border border-line rounded-xl overflow-hidden shadow-sm px-3 py-1.5 space-y-1">
      {/* Row 1: Compact unified header (Title, Period Pill, optional Search, View Switch & Tools) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={onBack}
            className="print:hidden p-1.5 rounded-lg bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg transition shrink-0"
            title="Back (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            {breadcrumb && breadcrumb.length > 0 && (
              <div className="text-[11px] text-fg-muted truncate leading-tight">
                {breadcrumb.map((c) => tr(c)).join(' › ')}
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              {icon}
              <h1 className="text-sm md:text-base font-bold text-fg truncate">{tr(title)}</h1>
              {scale && scale !== 'actual' && (
                <span className="text-[11px] text-warning border border-warning/40 px-2 py-0.5 rounded-md bg-surface-subtle font-semibold">
                  {SCALE_UNIT_LABELS[scale]}
                </span>
              )}
              {subtitle && (
                <span className="print:hidden text-xs text-fg-muted truncate hidden sm:inline">
                  • {tr(subtitle)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="print:hidden flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            tabIndex={-1}
            onClick={onChangePeriod}
            title={`${companyName || ''}${gstin ? ` • ${gstin}` : ''} • Change Period (Ctrl+F2)`}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface-subtle hover:border-accent text-fg transition tabular-nums shrink-0"
          >
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <span className="font-medium">{periodLabel}</span>
          </button>

          {onSearchChange && (
            <div className="relative w-44 md:w-52">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1.5 text-fg-muted" />
              <input
                type="text"
                aria-label="Filter report entries"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={tr(searchPlaceholder || 'Search... (Ctrl+F)')}
                className="w-full bg-surface-subtle border border-line focus:border-accent rounded-lg pl-8 pr-2.5 py-1 text-xs text-fg focus:outline-none"
              />
            </div>
          )}

          {extraControls.map((ctrl) => (
            <button
              key={ctrl.label}
              type="button"
              tabIndex={-1}
              onClick={ctrl.onClick}
              title={ctrl.title ? tr(ctrl.title) : undefined}
              className={`px-2.5 py-1 rounded-lg border transition font-medium ${
                ctrl.active
                  ? 'bg-accent text-accent-fg border-accent font-semibold shadow-sm'
                  : 'bg-surface-subtle border-line text-fg hover:bg-app hover:border-accent'
              }`}
            >
              {tr(ctrl.label)}
            </button>
          ))}

          {onToggleDetailed && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onToggleDetailed}
              title="Toggle Summary / Detailed View (Alt+F1)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium transition ${
                isDetailed
                  ? 'bg-accent text-accent-fg border-accent font-semibold shadow-sm'
                  : 'bg-surface-subtle border-line text-fg hover:bg-app hover:border-accent'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isDetailed ? t('repSummary') : t('repDetailed')}</span>
            </button>
          )}

          {onOpenMultiFilter && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onOpenMultiFilter}
              title="Multi-Criteria & Range Filter (Alt+F12)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium transition ${
                activeFilterCount > 0
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : 'bg-surface-subtle border-line text-fg hover:bg-app hover:border-accent'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{t('repFilters')}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          )}

          {onOpenF12 && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onOpenF12}
              title="Configure Report Display Columns & Scale (F12)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface-subtle hover:bg-app hover:border-accent text-accent font-semibold transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t('keyConfigure')}</span>
            </button>
          )}

          {(onExportCsv || onPrint) && (
            <div ref={exportMenuRef} className="relative inline-block lp-no-print">
              <button
                type="button"
                tabIndex={-1}
                data-testid="custom-export-btn"
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                onClick={() => setExportOpen((v) => !v)}
                title="Export Excel, CSV, PDF or Print (Alt+E)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface-subtle hover:bg-app hover:border-accent text-fg font-medium transition"
              >
                <Download className="w-3.5 h-3.5 text-success" />
                <span>{tr('Export')}</span>
                <ChevronDown className="w-3.5 h-3.5 text-fg-muted" />
              </button>
              {exportOpen && (
                <div role="menu" className="absolute right-0 mt-1 w-52 rounded-lg border border-line bg-surface-raised shadow-floating z-50 py-1 text-sm">
                  {onExportCsv && (
                    <>
                      <button type="button" role="menuitem" onClick={() => { setExportOpen(false); handleCustomExport(); }} className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-success" />
                        <span>{tr('Excel / Custom (Alt+E)')}</span>
                      </button>
                      <button type="button" role="menuitem" onClick={() => { setExportOpen(false); onExportCsv(); }} className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2">
                        <FileText className="w-4 h-4 text-accent" />
                        <span>{t('repExportCsv')}</span>
                      </button>
                    </>
                  )}
                  {onPrint && (
                    <>
                      <button type="button" role="menuitem" onClick={() => { setExportOpen(false); onPrint(); }} className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2">
                        <FileText className="w-4 h-4 text-danger" />
                        <span>{tr('Save as PDF')}</span>
                      </button>
                      <button type="button" role="menuitem" onClick={() => { setExportOpen(false); onPrint(); }} className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2">
                        <Printer className="w-4 h-4 text-fg-secondary" />
                        <span>{t('repPrint')} (Alt+P)</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Conditional Row 2: Active alerts / status / inline filter strip */}
      {statusBanner && (
        <div className="print:hidden pt-1.5 border-t border-line/60">
          {statusBanner}
        </div>
      )}

      {/* Print-only company, period & active filters metadata strip */}
      <div className="hidden print:block text-[11px] text-fg-secondary border-t border-line/60 pt-1">
        <span className="font-semibold text-fg">{companyName || 'Company'}</span>
        {gstin ? <span> • GSTIN: {gstin}</span> : null}
        <span> • {periodLabel}</span>
        {filterSummary ? <span> • Filters: {filterSummary}</span> : null}
      </div>
    </div>
  );
};
