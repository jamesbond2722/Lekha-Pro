/**
 * Gstr3bSetOffCard.tsx
 * ---------------------------------------------------------------------------
 * Batch 2 Task 2B UI: read-only card showing Rule 88A / 86B / 31D set-off
 * preview for GSTR-3B filing.
 *  - Per-head table: Output, ITC Used (by source), Cash, Remaining ITC.
 *  - Rule 86B banner when 1% cash floor is applied.
 *  - Statutory warnings list from gstSetOffEngine.
 * Non-data buttons (copy, dismiss) use tabIndex={-1}. Semantic tokens only.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { SetOffResult } from '../../../shared/gstBatch2Types';

export interface Gstr3bSetOffCardProps {
  result: SetOffResult;
  output: {
    igstPaise: number;
    cgstPaise: number;
    sgstPaise: number;
    cessPaise: number;
  };
  formatPaise: (paise: number) => string;
  onCopySummary?: () => void;
}

const headCells: Array<{ key: 'igst' | 'cgst' | 'sgst' | 'cess'; label: string }> = [
  { key: 'igst', label: 'IGST' },
  { key: 'cgst', label: 'CGST' },
  { key: 'sgst', label: 'SGST' },
  { key: 'cess', label: 'Cess' },
];

export const Gstr3bSetOffCard: React.FC<Gstr3bSetOffCardProps> = ({
  result,
  output,
  formatPaise,
  onCopySummary,
}) => {
  const headKey = (k: 'igst' | 'cgst' | 'sgst' | 'cess') => `${k}Paise` as const;

  return (
    <div className="border border-line rounded bg-surface p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm text-fg font-medium">GSTR-3B Set-Off Preview</div>
        <div className="flex items-center gap-2">
          {result.rule86bApplied && (
            <span className="px-2 py-0.5 text-[11px] text-warning bg-warning/10 rounded">
              Rule 86B Â· 1% cash floor
            </span>
          )}
          {result.rule86bRule31dApplied && (
            <span className="px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded">
              Rule 86B(f) Â· Rule 31D trader
            </span>
          )}
          {onCopySummary && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onCopySummary}
              className="px-2 py-0.5 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
            >
              Copy Summary
            </button>
          )}
        </div>
      </div>

      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-fg-muted text-xs border-b border-line">
            <th className="px-1 py-1 text-left">Head</th>
            <th className="px-1 py-1 text-right">Output</th>
            <th className="px-1 py-1 text-right">By IGST Credit</th>
            <th className="px-1 py-1 text-right">By CGST Credit</th>
            <th className="px-1 py-1 text-right">By SGST Credit</th>
            <th className="px-1 py-1 text-right">By Cess</th>
            <th className="px-1 py-1 text-right">Cash</th>
            <th className="px-1 py-1 text-right">Remaining ITC</th>
          </tr>
        </thead>
        <tbody>
          {headCells.map(({ key, label }) => {
            const outputVal = output[headKey(key)];
            const igstCred = result.paidByIgstCredit[headKey(key)];
            const cgstCred = result.paidByCgstCredit[headKey(key)];
            const sgstCred = result.paidBySgstCredit[headKey(key)];
            const cessCred = result.paidByCessCredit[headKey(key)];
            const cash = result.paidInCash[headKey(key)];
            const remaining = result.remainingItc[headKey(key)];
            const totalPaid = igstCred + cgstCred + sgstCred + cessCred + cash;
            const balanced = totalPaid === outputVal;
            return (
              <tr key={key} className="border-b border-line">
                <td className="px-1 py-1 text-fg">{label}</td>
                <td className="px-1 py-1 text-right text-fg">{formatPaise(outputVal)}</td>
                <td className="px-1 py-1 text-right text-fg-muted">{formatPaise(igstCred)}</td>
                <td className="px-1 py-1 text-right text-fg-muted">{formatPaise(cgstCred)}</td>
                <td className="px-1 py-1 text-right text-fg-muted">{formatPaise(sgstCred)}</td>
                <td className="px-1 py-1 text-right text-fg-muted">{formatPaise(cessCred)}</td>
                <td className={`px-1 py-1 text-right ${cash > 0 ? 'text-warning' : 'text-fg-muted'}`}>
                  {formatPaise(cash)}
                </td>
                <td className="px-1 py-1 text-right text-fg-muted">{formatPaise(remaining)}</td>
                <td className="px-1 py-1 text-right">
                  <span className={balanced ? 'text-success text-[11px]' : 'text-danger text-[11px]'}>
                    {balanced ? '\u2713' : '!'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {result.warnings.length > 0 && (
        <ul className="space-y-1">
          {result.warnings.map((w, i) => (
            <li
              key={`${w.code}-${i}`}
              className={
                w.severity === 'danger'
                  ? 'px-2 py-1 text-xs text-danger bg-danger/10 rounded'
                  : w.severity === 'warning'
                  ? 'px-2 py-1 text-xs text-warning bg-warning/10 rounded'
                  : 'px-2 py-1 text-xs text-accent bg-accent/10 rounded'
              }
            >
              <span className="font-medium">{w.title}</span>
              {' \u2014 '}
              <span className="text-fg-muted">{w.message}</span>
              {w.citation && (
                <span className="ml-1 text-[10px] text-fg-muted">({w.citation})</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
