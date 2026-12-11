import React from 'react';
import { HelpCircle } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionShortcut?: string;
  onAction?: () => void;
  helpLabel?: string;
  onOpenHelp?: () => void;
}

/**
 * Phase 2A Shared Empty State (F5):
 * Replaces ad-hoc "nothing here" strings with one clear explanation, primary
 * next action + keyboard shortcut, and contextual Help Center link.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  actionShortcut,
  onAction,
  helpLabel = 'Learn how this screen works',
  onOpenHelp,
}) => {
  return (
    <div className="w-full py-12 px-6 flex flex-col items-center justify-center text-center bg-surface border border-line rounded-lg my-3">
      {icon && (
        <div className="w-10 h-10 rounded-lg bg-accent-soft text-accent flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      <p className="text-sm text-fg-secondary max-w-md mt-1">{description}</p>

      {(actionLabel || onOpenHelp) && (
        <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
          {actionLabel && onAction && (
            <Button variant="primary" size="md" shortcut={actionShortcut} onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline focus:outline-none focus:ring-2 focus:ring-accent rounded px-1.5 py-1"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{helpLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
