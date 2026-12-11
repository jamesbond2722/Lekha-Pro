import React from 'react';
import { AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import type { EinvoiceFixScreen, EinvoiceReadinessResult } from '../../../electron/engine/gst/einvoiceTypes';

interface EinvoiceReadinessPanelProps {
  result: EinvoiceReadinessResult | null;
  loading?: boolean;
  onFixProblem?: (screen: EinvoiceFixScreen, entityId?: string) => void;
}

/**
 * Phase 4B-1: e-Invoice Pre-Export Readiness Checker Panel.
 * Displays plain-English validation problems with direct fix-it links to the exact screen
 * (Company Profile, Party Ledger, Voucher, or Stock Item) before allowing JSON export.
 */
export const EinvoiceReadinessPanel: React.FC<EinvoiceReadinessPanelProps> = ({
  result,
  loading = false,
  onFixProblem
}) => {
  if (loading) {
    return (
      <div role="status" className="p-3 rounded-lg bg-app border border-line text-xs text-fg-muted">
        Checking e-Invoice schema readiness…
      </div>
    );
  }

  if (!result) return null;

  if (result.ready) {
    return (
      <div className="p-3 rounded-lg bg-app border border-line text-xs text-success font-semibold flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Ready for e-Invoice IRP Export (Form GST INV-01 v1.1 verified).</span>
      </div>
    );
  }

  return (
    <div className="p-3 rounded-lg bg-app border border-danger/40 space-y-2 text-xs">
      <div className="flex items-center gap-2 font-bold text-danger">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>Export Blocked — {result.problems.length} e-Invoice Detail(s) Missing or Invalid</span>
      </div>

      <ul className="space-y-1.5 max-h-48 overflow-y-auto">
        {result.problems.map((p, idx) => (
          <li
            key={`${p.code}_${idx}`}
            className="px-2.5 py-1.5 rounded bg-surface border border-line flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <span className="font-semibold text-fg">{p.field}: </span>
              <span className="text-fg-secondary">{p.message}</span>
            </div>
            {onFixProblem && (
              <button
                type="button"
                onClick={() => onFixProblem(p.fixLink.screen, p.fixLink.entityId)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-line bg-app hover:border-accent text-accent font-semibold shrink-0"
              >
                <Wrench className="w-3 h-3" />
                <span>{p.fixLink.label}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
