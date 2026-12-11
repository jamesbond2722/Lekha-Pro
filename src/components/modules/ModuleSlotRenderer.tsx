import React from 'react';
import { ArrowUpRight, Puzzle } from 'lucide-react';
import type { ModuleDashboardCardDeclaration } from '../../shared/moduleManifest';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { useTranslation } from '../../i18n/LanguageContext';

export interface ModuleCardSlotProps {
  moduleId: string;
  card: ModuleDashboardCardDeclaration;
  metricDisplay?: string;
  subtitle?: string;
  onOpenView: (view: string, title: string) => void;
}

/**
 * Phase 4B Core Module Slot Renderer (Part D Core):
 * Renders module-contributed dashboard cards inside an isolated per-module
 * ErrorBoundary using LekhaPro's semantic theme tokens and shared typography.
 */
export const ModuleDashboardCardSlot: React.FC<ModuleCardSlotProps> = ({
  moduleId,
  card,
  metricDisplay = '—',
  subtitle,
  onOpenView,
}) => {
  const { tr } = useTranslation();
  const title = tr(card.defaultTitle);

  return (
    <ErrorBoundary scope="tab" screenTitle={`${moduleId}:${card.cardId}`}>
      <div
        role="button"
        tabIndex={0}
        data-focus-item="true"
        onClick={() => onOpenView(card.targetView, title)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenView(card.targetView, title);
          }
        }}
        className="group cursor-pointer bg-surface hover:bg-surface-subtle border border-line hover:border-accent focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent rounded-lg p-4 transition flex flex-col justify-between h-full"
      >
        <div>
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-md bg-accent-soft text-accent">
                <Puzzle className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-fg">{title}</span>
            </div>
            <ArrowUpRight className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
          </div>

          <div className="mt-3">
            <div className="text-xl font-bold text-fg lp-num">{metricDisplay}</div>
            {subtitle && <p className="text-xs text-fg-muted mt-1">{tr(subtitle)}</p>}
          </div>
        </div>

        <div className="mt-3 pt-2 border-t border-line text-xs text-accent flex items-center justify-between">
          <span>{tr('Open module')}</span>
          <span>Enter</span>
        </div>
      </div>
    </ErrorBoundary>
  );
};
