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
    <div className="bg-app px-5 py-3 border-b border-line flex items-center justify-between">
      <div className="flex items-center space-x-2">
        <Building2 className="w-5 h-5 text-accent" />
        <h2 className="text-sm font-bold text-fg">
          New Company Setup Wizard (Step {stepIndex + 1} of {steps.length})
        </h2>
      </div>
      <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1" title="Close (Esc)">
        <X className="w-5 h-5" />
      </button>
    </div>

    <div className="bg-surface px-5 py-2 border-b border-line flex items-center justify-between text-xs">
      {steps.map((step, index) => (
        <div
          key={step.key}
          className={`flex items-center space-x-1 ${
            index === stepIndex
              ? 'text-accent font-bold'
              : index < stepIndex
                ? 'text-success font-semibold'
                : 'text-fg-muted'
          }`}
        >
          <span
            className={`w-4 h-4 rounded-full flex items-center justify-center text-xs border ${
              index === stepIndex
                ? 'bg-accent text-accent-fg border-accent font-bold'
                : index < stepIndex
                  ? 'border-success text-success'
                  : 'border-line'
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
  <div className="bg-surface px-5 py-3 border-t border-line flex items-center justify-between">
    <button
      type="button"
      onClick={onBack}
      className="flex items-center space-x-1 px-4 py-2 rounded border border-line bg-app text-fg-secondary text-xs font-semibold hover:border-accent"
    >
      <ChevronLeft className="w-4 h-4" />
      <span>{isFirst ? 'Cancel (Esc)' : 'Back (Esc)'}</span>
    </button>

    <button
      type="button"
      disabled={isSubmitting}
      onClick={onNext}
      className="flex items-center space-x-1.5 px-5 py-2 rounded bg-accent text-accent-fg text-xs font-bold disabled:opacity-60"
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
