import React, { useState } from 'react';
import { Check, Copy, Filter, X } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { copyText } from '../../utils/copyText';

export type AuditMarkTone = 1 | 2 | 3 | 4;

export interface SpaceMarkSummary {
  count: number;
  debitPaise: number;
  creditPaise: number;
  netDiffPaise: number;
  netSide: 'Dr' | 'Cr';
}

interface SpaceMarkMathBarProps {
  summary: SpaceMarkSummary;
  activeTone?: AuditMarkTone;
  onSelectTone?: (tone: AuditMarkTone) => void;
  onlyMarked?: boolean;
  onToggleOnlyMarked?: () => void;
  onClearMarked: () => void;
}

const TONE_LABELS: Array<{ tone: AuditMarkTone; label: string; varName: string }> = [
  { tone: 1, label: 'Verify', varName: 'var(--mark-1)' },
  { tone: 2, label: 'OK', varName: 'var(--mark-2)' },
  { tone: 3, label: 'Follow-up', varName: 'var(--mark-3)' },
  { tone: 4, label: 'Flag', varName: 'var(--mark-4)' }
];

/**
 * Phase P19: Floating Selection Math Bar for Space-to-Mark rows.
 * Shows live Sum Dr, Sum Cr, Net difference, 4 audit colour tags, Filter Marked, and Copy.
 */
export const SpaceMarkMathBar: React.FC<SpaceMarkMathBarProps> = ({
  summary,
  activeTone = 1,
  onSelectTone,
  onlyMarked = false,
  onToggleOnlyMarked,
  onClearMarked
}) => {
  const [copied, setCopied] = useState(false);

  if (summary.count <= 0) return null;

  const handleCopy = async () => {
    const text = `Marked ${summary.count} rows | Dr: ${formatPaise(summary.debitPaise)} | Cr: ${formatPaise(summary.creditPaise)} | Net: ${formatPaise(summary.netDiffPaise)} ${summary.netSide}`;
    const res = await copyText(text);
    if (res.ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      role="status"
      aria-label="Marked rows summary"
      className="print:hidden px-3.5 py-2 rounded-lg border border-accent bg-surface-raised shadow-floating flex flex-wrap items-center justify-between gap-3 text-xs lp-num"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="px-2 py-0.5 rounded bg-accent text-accent-fg font-bold">
          {summary.count} marked (Space)
        </span>
        <span className="text-debit font-semibold">
          Dr: {formatPaise(summary.debitPaise)}
        </span>
        <span className="text-credit font-semibold">
          Cr: {formatPaise(summary.creditPaise)}
        </span>
        <span className="font-bold text-fg">
          Net: {formatPaise(summary.netDiffPaise)} {summary.netSide}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onSelectTone && (
          <div className="inline-flex items-center gap-1 border-r border-line pr-2">
            {TONE_LABELS.map((t) => (
              <button
                key={t.tone}
                type="button"
                onClick={() => onSelectTone(t.tone)}
                title={`Mark colour: ${t.label}`}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-xs ${
                  activeTone === t.tone ? 'border-accent bg-accent-soft font-semibold text-fg' : 'border-line bg-surface text-fg-muted'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.varName }} />
                <span className="hidden md:inline">{t.label}</span>
              </button>
            ))}
          </div>
        )}

        {onToggleOnlyMarked && (
          <button
            type="button"
            onClick={onToggleOnlyMarked}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold transition ${
              onlyMarked
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-surface border-line text-fg hover:border-accent'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{onlyMarked ? 'Showing Marked' : 'Filter Marked'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-surface hover:border-accent text-fg font-medium"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied ✓' : 'Copy Math'}</span>
        </button>

        <button
          type="button"
          onClick={onClearMarked}
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-surface hover:border-danger text-fg-muted hover:text-danger"
          title="Clear all marked rows"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
};
