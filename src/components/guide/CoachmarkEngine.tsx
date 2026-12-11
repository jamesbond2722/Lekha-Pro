import React, { useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, SkipForward } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useTranslation } from '../../i18n/LanguageContext';

export interface CoachmarkStepViewModel {
  id: string;
  anchorId: string;
  title: string;
  body: string;
  shortcutBadges?: string[];
  stepIndex: number;
  totalSteps: number;
}

interface CoachmarkEngineProps {
  isOpen: boolean;
  step: CoachmarkStepViewModel | null;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}

export const CoachmarkEngine: React.FC<CoachmarkEngineProps> = ({
  isOpen,
  step,
  onNext,
  onBack,
  onSkip
}) => {
  const { tr } = useTranslation();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    cardRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onSkip();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        onBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onNext, onBack, onSkip]);

  if (!isOpen || !step) return null;

  const isLast = step.stepIndex + 1 >= step.totalSteps;

  return (
    <ModalShell
      isOpen={isOpen && Boolean(step)}
      onDismiss={onSkip}
      ariaLabel={`${tr('Guided Tour')} — ${tr('Step')} ${step.stepIndex + 1} ${tr('of')} ${step.totalSteps}`}
      maxWidthClass="max-w-md"
      panelClassName="border-2 border-accent"
      header={
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-line text-xs">
          <span className="font-semibold text-accent">
            {tr('Step')} {step.stepIndex + 1} {tr('of')} {step.totalSteps}
          </span>
          <button
            type="button"
            onClick={onSkip}
            aria-label={tr('Close tour')}
            className="p-1 rounded hover:bg-surface-subtle text-fg-muted hover:text-fg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
      footer={
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-line text-xs">
          <button
            type="button"
            onClick={onSkip}
            className="px-2.5 py-1.5 rounded text-fg-muted hover:text-fg hover:bg-surface-subtle flex items-center gap-1 font-medium"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>{tr('Skip tour')}</span>
          </button>

          <div className="flex items-center gap-2">
            {step.stepIndex > 0 && (
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-1.5 rounded bg-app border border-line text-fg flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{tr('Back')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNext}
              className="px-3.5 py-1.5 rounded bg-accent text-accent-fg font-semibold flex items-center gap-1"
            >
              <span>{isLast ? tr('Finish') : tr('Next')}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      }
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        data-active-anchor={step.anchorId}
        className="p-4 text-xs text-fg space-y-3 focus:outline-none"
      >
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-fg">{tr(step.title)}</h3>
          <p className="text-fg-secondary leading-relaxed">{tr(step.body)}</p>
          {step.shortcutBadges && step.shortcutBadges.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {step.shortcutBadges.map((sc) => (
                <kbd
                  key={sc}
                  className="px-2 py-0.5 rounded bg-app border border-line font-mono text-[11px] text-fg"
                >
                  {sc}
                </kbd>
              ))}
            </div>
          )}
        </div>

        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-1" aria-hidden="true">
          {Array.from({ length: step.totalSteps }).map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full ${
                idx === step.stepIndex ? 'w-5 bg-accent' : 'w-1.5 bg-line'
              }`}
            />
          ))}
        </div>
      </div>
    </ModalShell>
  );
};
