import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface VoucherSectionCardProps {
  title: string;
  badgeText?: string;
  icon?: React.ReactNode;
  accentTone?: 'accent' | 'success' | 'warning';
  defaultExpanded?: boolean;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * Distinct shaded panel wrapper for lower voucher sections (Extra Charges,
 * Accounting Entries Dr/Cr Preview, E-Way Bill, TCS, GST Payable Effect) so
 * they never visually blend into the Line Items table.
 */
export const VoucherSectionCard: React.FC<VoucherSectionCardProps> = ({
  title,
  badgeText,
  icon,
  accentTone = 'accent',
  defaultExpanded = false,
  rightSlot,
  children,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const borderClass =
    accentTone === 'success'
      ? 'border-l-success'
      : accentTone === 'warning'
        ? 'border-l-warning'
        : 'border-l-accent';

  return (
    <section
      className={`rounded-lg border border-line border-l-4 ${borderClass} bg-surface overflow-hidden text-xs`}
    >
      <div className="bg-surface-subtle px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => children && setExpanded((v) => !v)}
          className="flex items-center gap-2 font-semibold text-fg hover:text-accent transition text-left"
        >
          {children && (expanded ? <ChevronDown className="w-3.5 h-3.5 text-fg-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-fg-muted" />)}
          {icon}
          <span className="uppercase tracking-wide text-2xs font-bold">{title}</span>
          {badgeText && (
            <span className="px-2 py-0.5 rounded-full bg-app border border-line text-2xs font-medium text-fg-secondary">
              {badgeText}
            </span>
          )}
        </button>
        {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
      </div>
      {expanded && children && <div className="p-3 border-t border-line bg-surface">{children}</div>}
    </section>
  );
};
