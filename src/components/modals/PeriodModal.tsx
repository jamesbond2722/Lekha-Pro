import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CalendarRange, Check, X } from 'lucide-react';
import { PERIOD_CHOICES, daysInclusive, isValidRange } from '../../shared/periodChoices';
import { SmartDateInput } from '../common/SmartDateInput';
import { syncFinancialYears, type FinancialYear } from '../../services/financialYearService';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

/**
 * Change Period (Ctrl+F2 or Alt+F2): an explicit From-To range used by every
 * report. Leaving it empty means "as on the working date".
 */
export const PeriodModal: React.FC = () => {
  const {
    isPeriodModalOpen,
    setIsPeriodModalOpen,
    periodFrom,
    periodTo,
    setPeriod,
    currentDate,
    activeCompany
  } = useApp();
  const { tr } = useTranslation();

  const [from, setFrom] = useState(periodFrom || activeCompany?.financialYearStart || currentDate);
  const [to, setTo] = useState(periodTo || currentDate);
  const [error, setError] = useState<string | null>(null);
  const [fiscalYears, setFiscalYears] = useState<FinancialYear[]>([]);

  useEffect(() => {
    if (!isPeriodModalOpen) return;
    setFrom(periodFrom || activeCompany?.financialYearStart || currentDate);
    setTo(periodTo || currentDate);
    setError(null);
    let cancelled = false;
    syncFinancialYears()
      .then((rows) => {
        if (!cancelled) setFiscalYears(rows || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isPeriodModalOpen, periodFrom, periodTo, currentDate, activeCompany?.financialYearStart]);

  const apply = () => {
    if (!isValidRange(from, to)) {
      setError('The From date must be on or before the To date.');
      return;
    }
    setPeriod(from, to);
    setIsPeriodModalOpen(false);
  };

  const goBackToWorkingDate = () => {
    setPeriod(null, null);
    setIsPeriodModalOpen(false);
  };

  const handleModalKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    const controls = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('input:not(:disabled), button[data-period-nav="true"]:not(:disabled), button[type="submit"]:not(:disabled)')
    );
    const active = document.activeElement as HTMLElement | null;
    const idx = active ? controls.indexOf(active) : -1;
    if (e.key === 'ArrowDown' && controls.length > 0) {
      e.preventDefault();
      const next = idx < 0 ? 0 : Math.min(controls.length - 1, idx + 1);
      controls[next]?.focus();
    } else if (e.key === 'ArrowUp' && controls.length > 0) {
      e.preventDefault();
      const prev = idx < 0 ? 0 : Math.max(0, idx - 1);
      controls[prev]?.focus();
    } else if (e.key === 'Backspace') {
      if (active instanceof HTMLInputElement && (active.selectionStart !== 0 || active.value.length > 0)) return;
      if (idx > 0) {
        e.preventDefault();
        controls[idx - 1]?.focus();
      }
    } else if (e.key === 'Enter' && active?.tagName === 'INPUT' && idx >= 0 && idx < 1) {
      e.preventDefault();
      controls[idx + 1]?.focus();
    }
  };

  return (
    <ModalShell
      isOpen={isPeriodModalOpen}
      onDismiss={() => setIsPeriodModalOpen(false)}
      onConfirm={apply}
      ariaLabel={tr('Change Period (Ctrl+F2)')}
      maxWidthClass="max-w-md"
      panelClassName="rounded-lg"
    >
      <form
        onSubmit={(e) => { e.preventDefault(); apply(); }}
        onKeyDown={handleModalKeyDown}
        className="flex flex-col text-fg"
      >
        <div className="px-4 py-3 border-b border-line flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarRange className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold">{tr('Change Period (Ctrl+F2)')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsPeriodModalOpen(false)}
            className="text-fg-muted hover:text-fg p-1"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-fg-muted">
              From
              <SmartDateInput
                autoFocus
                edge="start"
                value={from}
                referenceDate={currentDate}
                onChange={(iso) => { setFrom(iso); setError(null); }}
                onRangeShortcut={(nextFrom, nextTo) => {
                  setFrom(nextFrom);
                  setTo(nextTo);
                  setError(null);
                }}
                ariaLabel="Period From Date"
                placeholder="e.g. A23, A23 M24, fy23"
                className="mt-1 w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
              />
            </label>
            <label className="block text-xs font-semibold text-fg-muted">
              To
              <SmartDateInput
                edge="end"
                value={to}
                referenceDate={currentDate}
                onChange={(iso) => { setTo(iso); setError(null); }}
                ariaLabel="Period To Date"
                placeholder="e.g. M24, 31-03-24"
                className="mt-1 w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
              />
            </label>
          </div>

          <div className="text-xs text-fg-muted flex flex-wrap justify-between gap-2">
            <span>
              {isValidRange(from, to)
                ? `${daysInclusive(from, to)} days`
                : 'Check the dates: From must not be after To.'}
            </span>
            <span className="font-mono text-[11px]">Shortcuts: A23 M24, fy23, M24, +7, t</span>
          </div>

          <div>
            <div className="text-xs font-semibold text-fg-secondary mb-1.5">{tr('Quick choices')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PERIOD_CHOICES.map((choice) => {
                const quick = choice.range(currentDate);
                return (
                  <button
                    key={choice.id}
                    type="button"
                    data-period-nav="true"
                    onClick={() => {
                      setFrom(quick.from);
                      setTo(quick.to);
                      setError(null);
                    }}
                    className="text-left px-2.5 py-1.5 rounded border border-line bg-app hover:border-accent focus:outline-none focus:ring-2 focus:ring-accent text-xs text-fg-secondary hover:text-fg"
                  >
                    <span className="block font-semibold">{choice.label}</span>
                    <span className="block text-fg-muted">{daysInclusive(quick.from, quick.to)} days</span>
                  </button>
                );
              })}
            </div>
          </div>

          {fiscalYears.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-fg-secondary mb-1.5">{tr('Financial years in this company')}</div>
              <div className="flex flex-wrap gap-1.5">
                {fiscalYears.map((fy) => {
                  const selected = from === fy.start_date && to === fy.end_date;
                  return (
                      <button
                      key={fy.id}
                      type="button"
                      data-period-nav="true"
                      onClick={() => {
                        setFrom(fy.start_date);
                        setTo(fy.end_date);
                        setError(null);
                      }}
                      className={`px-2.5 py-1 rounded border text-xs font-mono transition ${
                        selected
                          ? 'bg-accent text-accent-fg border-accent font-bold'
                          : 'bg-app border-line text-fg-secondary hover:border-accent hover:text-fg'
                      }`}
                    >
                      {fy.label}{fy.status === 'closed' ? ' (Closed)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="p-2 rounded border border-danger text-danger text-xs font-semibold">
              {error}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-line flex items-center justify-between">
          <button
            type="button"
            data-period-nav="true"
            onClick={goBackToWorkingDate}
            className="text-xs text-fg-muted hover:text-fg underline focus:outline-none focus:ring-2 focus:ring-accent rounded px-1"
          >
            {tr('Back to working date')}
          </button>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              data-period-nav="true"
              onClick={() => setIsPeriodModalOpen(false)}
              className="px-3 py-1.5 rounded bg-app border border-line text-fg-secondary text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {tr('Cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-accent text-accent-fg text-xs font-bold flex items-center space-x-1 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{tr('Apply Period')}</span>
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};
