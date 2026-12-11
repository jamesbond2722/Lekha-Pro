/**
 * Rule42Tab.tsx
 * ---------------------------------------------------------------------------
 * Rule 42 (common credit reversal) breakdown table + fallback notice +
 * annual true-up hint. Pure display â€” all numbers come from the engine.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { Rule42Result } from '../../../../shared/gstBatch3Types';

export interface Rule42TabProps {
  result: Rule42Result;
  formatPaise: (paise: number) => string;
}

interface RowDef {
  label: string;
  key: keyof Rule42Result;
  hint?: string;
}

const ROWS: RowDef[] = [
  { label: 'T â€” Total common credit', key: 'T', hint: 'Common credit across taxable + exempt use' },
  { label: 'T1 â€” Exclusive taxable',  key: 'T1' },
  { label: 'T2 â€” Exclusive exempt',   key: 'T2' },
  { label: 'T3 â€” Non-business use',   key: 'T3' },
  { label: 'T4 â€” Time-barred / unpaid', key: 'T4' },
  { label: 'C1 = T âˆ’ T1 âˆ’ T2 âˆ’ T3',   key: 'C1' },
  { label: 'C2 = T4',                 key: 'C2' },
  { label: 'D1 = T2 + 5% C2',         key: 'D1' },
  { label: 'D2 = T3 + 5% C2',         key: 'D2' },
  { label: 'C3 = C1 âˆ’ D1 âˆ’ D2',       key: 'C3', hint: 'Common credit after exclusions' },
];

export const Rule42Tab: React.FC<Rule42TabProps> = ({ result, formatPaise }) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-fg-muted">
        <span>E = {formatPaise(result.effectiveE_Paise)}</span>
        <span>F = {formatPaise(result.effectiveF_Paise)}</span>
        <span>E/F = {result.effectiveF_Paise > 0 ? ((result.effectiveE_Paise / result.effectiveF_Paise) * 100).toFixed(2) : '0.00'}%</span>
        {result.usedFallback && (
          <span className="px-1.5 py-0.5 text-[10px] text-accent bg-accent/10 rounded">
            Rule 42(1)(i) fallback applied
          </span>
        )}
      </div>

      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-fg-muted text-xs border-b border-line">
            <th className="px-2 py-1 text-left">Component</th>
            <th className="px-2 py-1 text-right">IGST</th>
            <th className="px-2 py-1 text-right">CGST</th>
            <th className="px-2 py-1 text-right">SGST</th>
            <th className="px-2 py-1 text-right">Cess</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const val = result[r.key];
            if (val === null || typeof val !== 'object' || !('igstPaise' in val)) return null;
            const heads = val as { igstPaise: number; cgstPaise: number; sgstPaise: number; cessPaise: number };
            const bold = r.key === 'C3' || r.key === 'C1';
            return (
              <tr key={r.key} className={`border-b border-line ${bold ? 'text-fg font-medium' : 'text-fg'}`}>
                <td className="px-2 py-1">
                  {r.label}
                  {r.hint && <span className="ml-1 text-[10px] text-fg-muted">({r.hint})</span>}
                </td>
                <td className="px-2 py-1 text-right">{formatPaise(heads.igstPaise)}</td>
                <td className="px-2 py-1 text-right">{formatPaise(heads.cgstPaise)}</td>
                <td className="px-2 py-1 text-right">{formatPaise(heads.sgstPaise)}</td>
                <td className="px-2 py-1 text-right">{formatPaise(heads.cessPaise)}</td>
              </tr>
            );
          })}
          <tr className="border-b border-line text-warning font-medium">
            <td className="px-2 py-1">Reversal this period = C3 Ã— E/F</td>
            <td className="px-2 py-1 text-right">{formatPaise(result.reversalThisPeriodPaise.igstPaise)}</td>
            <td className="px-2 py-1 text-right">{formatPaise(result.reversalThisPeriodPaise.cgstPaise)}</td>
            <td className="px-2 py-1 text-right">{formatPaise(result.reversalThisPeriodPaise.sgstPaise)}</td>
            <td className="px-2 py-1 text-right">{formatPaise(result.reversalThisPeriodPaise.cessPaise)}</td>
          </tr>
        </tbody>
      </table>

      <div className="text-[11px] text-fg-muted">
        Annual true-up under Rule 42(2) is required by 31-Dec of the following FY.
        E includes Nil, Exempt, Non-GST, Outward RCM, Land/Post-CC Building (SDV),
        1% of Securities Sale, and warehoused pre-clearance. F is total turnover of the period.
      </div>
    </div>
  );
};
