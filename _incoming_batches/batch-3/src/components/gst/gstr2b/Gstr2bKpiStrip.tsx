/**
 * Gstr2bKpiStrip.tsx
 * ---------------------------------------------------------------------------
 * KPI cards for GSTR-2B reconciliation. Semantic tokens only.
 * ---------------------------------------------------------------------------
 */
import React from 'react';

export interface Gstr2bKpiStripProps {
  matched: number;
  mismatch: number;
  probable: number;
  in2bOnly: number;
  inBooksOnly: number;
  itcAtRiskPaise: number;
  formatPaise: (paise: number) => string;
}

const Tile: React.FC<{
  label: string;
  value: string;
  tone: 'success' | 'warning' | 'danger' | 'muted' | 'accent';
  onClick?: () => void;
}> = ({ label, value, tone, onClick }) => {
  const toneClass =
    tone === 'success' ? 'text-success bg-success/10' :
    tone === 'warning' ? 'text-warning bg-warning/10' :
    tone === 'danger'  ? 'text-danger bg-danger/10' :
    tone === 'accent'  ? 'text-accent bg-accent/10' :
    'text-fg bg-surface-muted';
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={onClick}
      className={`flex flex-col items-start px-3 py-2 rounded border border-line ${toneClass} min-w-[110px]`}
    >
      <span className="text-[10px] text-fg-muted uppercase tracking-wide">{label}</span>
      <span className="text-base font-semibold tabular-nums">{value}</span>
    </button>
  );
};

export const Gstr2bKpiStrip: React.FC<Gstr2bKpiStripProps> = ({
  matched, mismatch, probable, in2bOnly, inBooksOnly, itcAtRiskPaise, formatPaise,
}) => (
  <div className="flex flex-wrap gap-2">
    <Tile label="Matched"      value={String(matched)}      tone="success" />
    <Tile label="Mismatch"     value={String(mismatch)}     tone="warning" />
    <Tile label="Probable"     value={String(probable)}     tone="warning" />
    <Tile label="In 2B only"   value={String(in2bOnly)}     tone="danger" />
    <Tile label="In books only" value={String(inBooksOnly)} tone="accent" />
    <Tile label="ITC at risk"  value={formatPaise(itcAtRiskPaise)} tone="danger" />
  </div>
);
