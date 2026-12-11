import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Calendar, Check, X } from 'lucide-react';
import { SmartDateInput } from '../common/SmartDateInput';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

export const DateModal: React.FC = () => {
  const { isDateModalOpen, setIsDateModalOpen, currentDate, setCurrentDate } = useApp();
  const { tr } = useTranslation();
  const [selectedDate, setSelectedDate] = useState(currentDate);
  const latestDateRef = useRef(currentDate);

  useEffect(() => {
    if (isDateModalOpen) {
      setSelectedDate(currentDate);
      latestDateRef.current = currentDate;
    }
  }, [isDateModalOpen, currentDate]);

  const applyDate = () => {
    setCurrentDate(latestDateRef.current || selectedDate);
    setIsDateModalOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    applyDate();
  };

  return (
    <ModalShell
      isOpen={isDateModalOpen}
      onDismiss={() => setIsDateModalOpen(false)}
      onConfirm={applyDate}
      ariaLabel={tr('Change Voucher Date (F2)')}
      maxWidthClass="max-w-sm"
      panelClassName="border-2 border-accent"
      header={
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold text-fg uppercase tracking-wider font-mono">
              {tr('Change Voucher Date (F2)')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsDateModalOpen(false)}
            className="text-fg-muted hover:text-fg p-1"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >

        <form
          onSubmit={handleSave}
          onKeyDown={(e) => {
            const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input, button'));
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
            } else if (e.key === 'Backspace' && active?.tagName === 'BUTTON' && idx > 0) {
              e.preventDefault();
              controls[idx - 1]?.focus();
            }
          }}
          className="p-4 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-fg-muted mb-1.5 font-mono">
              {tr('Working Date')} (5, 05-06, 05062026):
            </label>
            <SmartDateInput
              autoFocus
              value={selectedDate}
              referenceDate={currentDate}
              onChange={(iso) => {
                latestDateRef.current = iso;
                setSelectedDate(iso);
              }}
              ariaLabel="Working Date"
              className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm font-mono text-fg focus:outline-none"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setIsDateModalOpen(false)}
              className="px-3 py-1.5 rounded bg-app border border-line text-fg-muted text-xs font-semibold"
            >
              {tr('Cancel (Esc)')}
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-accent text-accent-fg text-xs font-bold flex items-center space-x-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{tr('Apply Date')}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
