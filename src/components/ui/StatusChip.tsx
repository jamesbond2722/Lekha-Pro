import React from 'react';

export type StatusChipTone = 'eligible' | 'blocked' | 'pending' | 'posted' | 'cancelled' | 'neutral';

export interface StatusChipProps {
  tone: StatusChipTone;
  children: React.ReactNode;
  title?: string;
}

const TONE_CLASSES: Record<StatusChipTone, string> = {
  eligible: 'bg-[var(--success-soft)] text-success border-success/30',
  posted: 'bg-[var(--success-soft)] text-success border-success/30',
  blocked: 'bg-[var(--danger-soft)] text-danger border-danger/30',
  cancelled: 'bg-[var(--danger-soft)] text-danger border-danger/30',
  pending: 'bg-[var(--warning-soft)] text-warning border-warning/35',
  neutral: 'bg-surface-subtle text-fg-secondary border-line',
};

export const StatusChip: React.FC<StatusChipProps> = ({ tone, children, title }) => {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-2xs font-semibold leading-tight whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
};
