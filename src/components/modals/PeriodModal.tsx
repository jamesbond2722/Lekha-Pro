import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CalendarRange, Check, X } from 'lucide-react';
import { useShortcut } from '../../shortcuts/useShortcut';
import { PERIOD_CHOICES, daysInclusive, isValidRange } from '../../shared/periodChoices';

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

  const [from, setFrom] = useState(periodFrom || activeCompany?.financialYearStart || currentDate);
  const [to, setTo] = useState(periodTo || currentDate);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPeriodModalOpen) return;
    setFrom(periodFrom || activeCompany?.financialYearStart || currentDate);
    setTo(periodTo || currentDate);
    setError(null);
  }, [isPeriodModalOpen, periodFrom, periodTo, currentDate, activeCompany?.financialYearStart]);

  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isPeriodModalOpen,
    handlers: {
      dialog_dismiss: () => setIsPeriodModalOpen(false)
    }
  });

  if (!isPeriodModalOpen) return null;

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

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-surface border border-line rounded-lg shadow-2xl w-full max-w-md overflow-hidden flex flex-col text-fg">
        <div className="px-4 py-3 border-b border-line flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarRange className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold">Change Period (Ctrl+F2)</h2>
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
            <label className="block text-xs font-semibold text-fg-secondary">
              From
              <input
                type="date"
                autoFocus
                value={from}
                onChange={(e) => { setFrom(e.target.value); setError(null); }}
                className="mt-1 w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
              />
            </label>
            <label className="block text-xs font-semibold text-fg-secondary">
              To
              <input
                type="date"
                value={to}
                onChange={(e) => { setTo(e.target.value); setError(null); }}
                className="mt-1 w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
              />
            </label>
          </div>

          <div className="text-xs text-fg-muted">
            {isValidRange(from, to)
              ? `${daysInclusive(from, to)} days`
              : 'Check the dates: From must not be after To.'}
          </div>

          <div>
            <div className="text-xs font-semibold text-fg-secondary mb-1.5">Quick choices</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PERIOD_CHOICES.map((choice) => {
                const quick = choice.range(currentDate);
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => {
                      setFrom(quick.from);
                      setTo(quick.to);
                      setError(null);
                    }}
                    className="text-left px-2.5 py-1.5 rounded border border-line bg-app hover:border-accent text-xs text-fg-secondary hover:text-fg"
                  >
                    <span className="block font-semibold">{choice.label}</span>
                    <span className="block text-fg-muted">{daysInclusive(quick.from, quick.to)} days</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div role="alert" className="p-2 rounded border border-danger text-danger text-xs font-semibold">
              {error}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-line flex items-center justify-between">
          <button
            type="button"
            onClick={goBackToWorkingDate}
            className="text-xs text-fg-muted hover:text-fg underline"
          >
            Back to working date
          </button>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsPeriodModalOpen(false)}
              className="px-3 py-1.5 rounded bg-app border border-line text-fg-secondary text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={apply}
              className="px-4 py-1.5 rounded bg-accent text-on-accent text-xs font-bold flex items-center space-x-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply Period</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
