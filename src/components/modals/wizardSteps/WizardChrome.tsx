import React from 'react';
import { Building2, X, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';

export interface WizardStepMeta {
  key: string;
  label: string;
}

export const WizardHeader: React.FC<{
  stepIndex: number;
  steps: WizardStepMeta[];
  onClose: () => void;
}> = ({ stepIndex, steps, onClose }) => (
  <>
    <div className="bg-surface-subtle px-5 py-3.5 border-b border-line flex items-center justify-between">
      <div className="flex items-center space-x-2.5">
        <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
          <Building2 className="w-4 h-4" />
        </span>
        <h2 className="text-sm font-bold text-fg">
          New Company Setup Wizard (Step {stepIndex + 1} of {steps.length})
        </h2>
      </div>
      <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1.5 rounded-lg hover:bg-surface transition" title="Close (Esc)">
        <X className="w-4 h-4" />
      </button>
    </div>

    <div className="bg-surface px-5 py-2.5 border-b border-line flex items-center justify-between text-xs">
      {steps.map((step, index) => (
        <div
          key={step.key}
          className={`flex items-center space-x-1.5 ${
            index === stepIndex
              ? 'text-accent font-semibold'
              : index < stepIndex
                ? 'text-success font-medium'
                : 'text-fg-muted'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] border ${
              index === stepIndex
                ? 'bg-accent text-accent-fg border-accent font-bold'
                : index < stepIndex
                  ? 'bg-[var(--success-soft)] border-success text-success font-semibold'
                  : 'border-line bg-surface-subtle'
            }`}
          >
            {index + 1}
          </span>
          <span className="hidden sm:inline">{step.label}</span>
        </div>
      ))}
    </div>
  </>
);

export const WizardFooter: React.FC<{
  isFirst: boolean;
  isLast: boolean;
  isSubmitting: boolean;
  onBack: () => void;
  onNext: () => void;
}> = ({ isFirst, isLast, isSubmitting, onBack, onNext }) => (
  <div className="bg-surface-subtle px-5 py-3 border-t border-line flex items-center justify-between">
    <button
      type="button"
      onClick={onBack}
      className="flex items-center space-x-1 px-4 py-2 rounded-lg border border-line bg-surface hover:bg-app text-fg-secondary hover:text-fg text-xs font-medium transition"
    >
      <ChevronLeft className="w-4 h-4" />
      <span>{isFirst ? 'Cancel (Esc)' : 'Back (Esc)'}</span>
    </button>

    <button
      type="button"
      disabled={isSubmitting}
      onClick={onNext}
      className="flex items-center space-x-1.5 px-5 py-2 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 transition shadow-sm disabled:opacity-60"
    >
      {isLast ? <CheckCircle2 className="w-4 h-4" /> : <ChevronRight className="w-4 h-4 order-2" />}
      <span>
        {isLast
          ? isSubmitting
            ? 'Creating the company…'
            : 'Create Company (Ctrl+Enter)'
          : 'Next (Enter)'}
      </span>
    </button>
  </div>
);
