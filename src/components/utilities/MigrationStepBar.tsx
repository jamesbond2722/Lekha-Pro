import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface MigrationStepBarProps {
  currentStep: 1 | 2 | 3;
}

export const MigrationStepBar: React.FC<MigrationStepBarProps> = ({ currentStep }) => {
  const { tr } = useTranslation();
  const steps: Array<{ num: 1 | 2 | 3; title: string; hint: string }> = [
    { num: 1, title: '1. Choose Source', hint: 'Live Port 9000, Excel/CSV or XML' },
    { num: 2, title: '2. Review Summary', hint: 'Verify company & financial years' },
    { num: 3, title: '3. Import Safely', hint: 'Save into books with backup' }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
      {steps.map((s) => {
        const done = currentStep > s.num || (currentStep === 3 && s.num === 3);
        const active = currentStep === s.num;
        return (
          <div
            key={s.num}
            className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 transition ${
              active
                ? 'bg-accent-soft/50 border-accent text-fg font-semibold'
                : done
                  ? 'bg-surface border-success/40 text-fg'
                  : 'bg-surface border-line text-fg-muted'
            }`}
          >
            {done && currentStep > s.num ? (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
            ) : (
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                  active ? 'bg-accent text-accent-fg' : 'bg-app border border-line text-fg-muted'
                }`}
              >
                {s.num}
              </span>
            )}
            <div className="min-w-0">
              <div className="truncate font-semibold">{tr(s.title)}</div>
              <div className="text-[11px] text-fg-muted truncate font-normal">{tr(s.hint)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
