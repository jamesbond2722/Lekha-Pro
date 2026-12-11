import React from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useOnboardingForm } from '../onboarding/useOnboardingForm';
import { OnboardingProfileSection } from '../onboarding/OnboardingProfileSection';
import { OnboardingTaxSection } from '../onboarding/OnboardingTaxSection';
import { OnboardingBankPrefsSection } from '../onboarding/OnboardingBankPrefsSection';

interface PostImportOnboardingCardProps {
  onComplete: () => void;
}

export const PostImportOnboardingCard: React.FC<PostImportOnboardingCardProps> = ({ onComplete }) => {
  const f = useOnboardingForm(onComplete);

  return (
    <ModalShell
      isOpen={true}
      onDismiss={() => void f.handleSkip()}
      onConfirm={() => void f.handleSaveAndContinue()}
      ariaLabel="Complete Your Company Profile & Tax Applicability"
      maxWidthClass="max-w-3xl"
      panelClassName="border-2 border-accent max-h-[92vh]"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div data-testid="post-import-onboarding-card" className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs">
        <div className="bg-surface-subtle px-5 py-3.5 border-b border-line flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-accent-soft text-accent">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-fg">Complete Your Company Profile &amp; Tax Applicability</h3>
              <p className="text-[11px] text-fg-muted">
                Tell LekhaPro your entity type, GST status, and turnover band so invoices &amp; TDS/TCS alerts work accurately.
              </p>
            </div>
          </div>
          <button type="button" tabIndex={-1} onClick={() => void f.handleSkip()} className="text-fg-muted hover:text-fg p-1" title="Skip for Now (Esc)">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <OnboardingProfileSection {...f} />
          <OnboardingTaxSection {...f} />
          <OnboardingBankPrefsSection {...f} onChooseBackupFolder={() => void f.handleChooseBackupFolder()} />
        </div>

        <div className="bg-surface-subtle px-5 py-3 border-t border-line flex items-center justify-between gap-2 shrink-0">
          <button type="button" tabIndex={-1} onClick={() => void f.handleSkip()} className="px-3 py-1.5 rounded-lg border border-line bg-surface text-fg-muted hover:text-fg">
            Skip for Now
          </button>
          <button
            type="button"
            disabled={f.saving}
            onClick={() => void f.handleSaveAndContinue()}
            className="px-4 py-2 rounded-lg bg-accent text-accent-fg font-bold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{f.saving ? 'Saving Profile & Preferences...' : 'Save & Open Books'}</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
