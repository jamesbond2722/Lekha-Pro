import React from 'react';

export interface ToolbarProps {
  title: string;
  subtitle?: string;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  className?: string;
}

/**
 * Phase 2A Shared UI Primitive:
 * Flat, single-level register/report toolbar avoiding nested card-inside-card chrome.
 */
export const Toolbar: React.FC<ToolbarProps> = ({
  title,
  subtitle,
  leftSlot,
  rightSlot,
  className = '',
}) => {
  return (
    <header
      className={`px-4 py-2.5 bg-surface border-b border-line flex flex-wrap items-center justify-between gap-2 shrink-0 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-fg truncate leading-tight">{title}</h1>
          {subtitle && (
            <p className="text-xs text-fg-muted truncate leading-tight mt-0.5">{subtitle}</p>
          )}
        </div>
        {leftSlot && <div className="flex flex-wrap items-center gap-2">{leftSlot}</div>}
      </div>

      {rightSlot && (
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">{rightSlot}</div>
      )}
    </header>
  );
};
