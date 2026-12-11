import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Info } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';

export interface GstTieOutRow {
  id: string;
  label: string;
  booksPaise: number;
  gstrPaise: number;
  variancePaise: number;
  status: 'OK' | 'Breach';
  sourceNote: string;
  breachVouchers?: Array<{ voucherNumber: string; date: string; partyName: string; reason: string; diffPaise: number }>;
}

export interface GstTieOutExplainerCardProps {
  periodLabel: string;
  rows: GstTieOutRow[];
  onOpenVoucher?: (voucherNumber: string) => void;
}

/**
 * Phase 2 Polish (Screenshot 6):
 *   - Fixes literal `\u00B7` escapes -> proper middle dot `·`.
 *   - Plain-English explainer showing where Books vs GSTR numbers come from.
 *   - Click any Breach row to inspect the exact vouchers causing the variance.
 */
export const GstTieOutExplainerCard: React.FC<GstTieOutExplainerCardProps> = ({
  periodLabel,
  rows,
  onOpenVoucher,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(true);

  return (
    <section className="bg-surface border border-line rounded-xl overflow-hidden text-xs">
      <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-surface-subtle">
        <div className="font-bold text-fg text-sm">
          Books ↔ GST Tie-Out · {periodLabel}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHowItWorks((v) => !v)}
            className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
          >
            <Info className="w-3.5 h-3.5" />
            <span>{showHowItWorks ? 'Hide explanation' : 'How are these figures calculated?'}</span>
          </button>
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--danger-soft)] text-danger font-semibold text-2xs">
            Rule 88C · DRC-01B
          </span>
        </div>
      </div>

      {showHowItWorks && (
        <div className="px-4 py-2.5 bg-app border-b border-line text-fg-secondary space-y-1 leading-relaxed">
          <div>
            <strong className="text-fg">Books column:</strong> Total of your posted Sales, Purchase, and Credit/Debit Note vouchers in LekhaPro for {periodLabel}.
          </div>
          <div>
            <strong className="text-fg">GSTR column:</strong> Auto-computed from LekhaPro&apos;s GSTR-1 / GSTR-3B return tables (and imported GSTR-2B JSON for ITC). If you have not uploaded GSTR-2B JSON yet, GSTR Input Tax Credit shows ₹0.00.
          </div>
          <div>
            <strong className="text-fg">Why Variance happens:</strong> Usually an invoice with an incomplete/invalid GSTIN, missing Place of Supply, or round-off/credit-note bucket mismatch. Click any <strong className="text-danger">Breach</strong> row below to see the exact vouchers.
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse lp-num">
          <thead className="bg-surface-subtle border-b border-line text-2xs uppercase text-fg-secondary">
            <tr>
              <th className="py-2 px-4">Check</th>
              <th className="py-2 px-3 text-right">Books</th>
              <th className="py-2 px-3 text-right">GSTR</th>
              <th className="py-2 px-3 text-right">Variance</th>
              <th className="py-2 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              const isOpen = expandedId === r.id;
              const hasDrill = r.status === 'Breach' && (r.breachVouchers?.length || 0) > 0;
              return (
                <React.Fragment key={r.id}>
                  <tr
                    onClick={() => hasDrill && setExpandedId(isOpen ? null : r.id)}
                    className={hasDrill ? 'cursor-pointer hover:bg-row-hover' : ''}
                  >
                    <td className="py-2.5 px-4 font-semibold text-fg">
                      <div className="flex items-center gap-1.5">
                        {hasDrill && (isOpen ? <ChevronDown className="w-3.5 h-3.5 text-accent" /> : <ChevronRight className="w-3.5 h-3.5 text-fg-muted" />)}
                        <span>{r.label}</span>
                      </div>
                      <div className="text-2xs font-normal text-fg-muted">{r.sourceNote}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-fg">{formatPaise(r.booksPaise)}</td>
                    <td className="py-2.5 px-3 text-right text-fg-secondary">{formatPaise(r.gstrPaise)}</td>
                    <td className={`py-2.5 px-3 text-right font-semibold ${r.status === 'Breach' ? 'text-danger' : 'text-fg-secondary'}`}>
                      {formatPaise(r.variancePaise)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {r.status === 'Breach' ? (
                        <span className="inline-flex items-center gap-1 text-danger font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Breach</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-success font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>OK</span>
                        </span>
                      )}
                    </td>
                  </tr>
                  {isOpen && r.breachVouchers && (
                    <tr className="bg-app">
                      <td colSpan={5} className="px-6 py-2.5 space-y-1">
                        <div className="text-2xs font-semibold uppercase text-fg-secondary">
                          Vouchers causing variance ({r.breachVouchers.length})
                        </div>
                        {r.breachVouchers.map((bv, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 py-1 border-b border-line/60 last:border-b-0">
                            <div>
                              <button
                                type="button"
                                onClick={() => onOpenVoucher?.(bv.voucherNumber)}
                                className="font-mono font-semibold text-accent hover:underline"
                              >
                                {bv.voucherNumber}
                              </button>
                              <span className="text-fg-muted"> · {bv.date} · {bv.partyName} — {bv.reason}</span>
                            </div>
                            <span className="font-semibold text-danger">{formatPaise(bv.diffPaise)}</span>
                          </div>
                        ))}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
