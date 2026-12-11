/**
 * LekhaPro: Phase 8B — Plain SVG Clickable Period Bucket Bar Chart
 * Zero chart libraries. Indian number axis labels (₹k / ₹L / ₹Cr).
 * Distinguishes Debit vs Credit with both solid/hatched patterns AND Dr/Cr markers
 * (never colour alone). Supports click, ArrowLeft/ArrowRight, and Enter drill-down.
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';

export interface BucketChartPoint {
  bucketKey: string;
  bucketLabel: string;
  fromDate: string;
  toDate: string;
  debitPaise: number;
  creditPaise: number;
}

export function formatIndianAxisRupees(paise: number): string {
  const rupees = Math.round(Math.abs(paise || 0) / 100);
  if (rupees >= 10_000_000) return `₹${(rupees / 10_000_000).toFixed(1)}Cr`;
  if (rupees >= 100_000) return `₹${(rupees / 100_000).toFixed(1)}L`;
  if (rupees >= 1_000) return `₹${(rupees / 1_000).toFixed(0)}k`;
  return `₹${rupees.toLocaleString('en-IN')}`;
}

interface PeriodBucketBarChartProps {
  title: string;
  points: BucketChartPoint[];
  debitLabel?: string;
  creditLabel?: string;
  onSelectBucket: (point: BucketChartPoint) => void;
}

export const PeriodBucketBarChart: React.FC<PeriodBucketBarChartProps> = ({
  title,
  points,
  debitLabel = 'Debit (Dr)',
  creditLabel = 'Credit (Cr)',
  onSelectBucket
}) => {
  const [activeIdx, setActiveIdx] = useState(0);

  if (!points || points.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface p-6 text-center text-xs text-fg-muted">
        No period movement to chart.
      </div>
    );
  }

  const maxPaise = Math.max(
    100,
    ...points.map((p) => Math.max(Math.abs(p.debitPaise || 0), Math.abs(p.creditPaise || 0)))
  );

  const chartH = 190;
  const topPad = 20;
  const bottomPad = 42;
  const leftPad = 56;
  const slotW = Math.max(46, Math.min(78, Math.floor(640 / Math.max(points.length, 1))));
  const svgW = Math.max(360, leftPad + points.length * slotW + 20);
  const plotH = chartH - topPad - bottomPad;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const focused = points[Math.min(activeIdx, points.length - 1)];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(points.length - 1, i + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (focused) onSelectBucket(focused);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-bold text-fg">{title}</div>
        <div className="flex items-center gap-4 text-fg-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm bg-accent" />
            <span>{debitLabel} (Solid ▲)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm border border-warning bg-warning/30" />
            <span>{creditLabel} (Hatched ▼)</span>
          </span>
        </div>
      </div>

      <div
        role="region"
        aria-label={`${title} bar chart. Use Left and Right arrow keys to move across periods and press Enter to open vouchers.`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="overflow-x-auto focus:outline-none focus:ring-2 focus:ring-accent rounded-lg"
      >
        <svg width={svgW} height={chartH} className="block select-none" data-testid="period-bucket-svg">
          <defs>
            <pattern id="lpCreditHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="fill-warning/25" />
              <line x1="0" y1="0" x2="0" y2="6" className="stroke-warning" strokeWidth="2" />
            </pattern>
          </defs>

          {ticks.map((t) => {
            const y = topPad + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={leftPad} y1={y} x2={svgW - 10} y2={y} className="stroke-line" strokeDasharray="2 2" />
                <text x={leftPad - 6} y={y + 3} textAnchor="end" className="fill-fg-muted text-[10px] font-mono">
                  {formatIndianAxisRupees(maxPaise * t)}
                </text>
              </g>
            );
          })}

          {points.map((pt, idx) => {
            const xBase = leftPad + idx * slotW + 6;
            const barW = Math.max(10, Math.floor((slotW - 16) / 2));
            const drH = Math.round((Math.abs(pt.debitPaise || 0) / maxPaise) * plotH);
            const crH = Math.round((Math.abs(pt.creditPaise || 0) / maxPaise) * plotH);
            const isSelected = idx === activeIdx;

            return (
              <g
                key={pt.bucketKey}
                data-testid={`bucket-bar-${pt.bucketKey}`}
                className="cursor-pointer"
                onClick={() => { setActiveIdx(idx); onSelectBucket(pt); }}
              >
                {isSelected && (
                  <rect
                    x={xBase - 3}
                    y={topPad - 4}
                    width={barW * 2 + 10}
                    height={plotH + 8}
                    rx={4}
                    className="fill-accent-soft/50 stroke-accent"
                    strokeWidth={1}
                  />
                )}
                <rect
                  x={xBase}
                  y={topPad + plotH - drH}
                  width={barW}
                  height={Math.max(drH, pt.debitPaise > 0 ? 2 : 0)}
                  rx={2}
                  className="fill-accent"
                >
                  <title>{`${pt.bucketLabel} — ${debitLabel}: ${formatPaise(pt.debitPaise)}`}</title>
                </rect>
                <rect
                  x={xBase + barW + 4}
                  y={topPad + plotH - crH}
                  width={barW}
                  height={Math.max(crH, pt.creditPaise > 0 ? 2 : 0)}
                  rx={2}
                  fill="url(#lpCreditHatch)"
                  className="stroke-warning"
                  strokeWidth={1}
                >
                  <title>{`${pt.bucketLabel} — ${creditLabel}: ${formatPaise(pt.creditPaise)}`}</title>
                </rect>
                <text
                  x={xBase + barW + 2}
                  y={chartH - 18}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${isSelected ? 'fill-accent font-bold' : 'fill-fg-secondary'}`}
                >
                  {pt.bucketLabel.slice(0, 10)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {focused && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-secondary border-t border-line pt-2">
          <span>
            Selected: <strong className="text-fg">{focused.bucketLabel}</strong> ({focused.fromDate} to {focused.toDate})
          </span>
          <span className="font-mono">
            {debitLabel}: <strong className="text-fg">{formatPaise(focused.debitPaise)}</strong> · {creditLabel}:{' '}
            <strong className="text-fg">{formatPaise(focused.creditPaise)}</strong>
          </span>
          <button
            type="button"
            onClick={() => onSelectBucket(focused)}
            className="text-accent hover:underline font-semibold"
          >
            Open Vouchers (Enter) →
          </button>
        </div>
      )}
    </div>
  );
};
