import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, ShieldCheck, FileCheck2, RefreshCw, ExternalLink, Wrench, HelpCircle } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { Gstr2bRecord } from '../../../electron/engine/gst/types';
import type { GstComparisonResult } from '../../../electron/engine/gst/gstReconciliationEngine';
import { GstAuditComparisonCard } from './GstAuditComparisonCard';
import { Gstr2bImportButton } from './gstr2b/Gstr2bImportButton';
import type { ParsedGstr2bRecord } from '../../../electron/engine/gst/gstr2bJsonParser';

export interface GstIssue {
  checkId?: string;
  repairable?: boolean;
  voucherId?: string;
  ledgerId?: string;
  itemId?: string;
  entityName?: string;
  suggestedRateBp?: number;
  severity: 'ERROR' | 'WARNING' | 'INFO';
  title: string;
  description: string;
  count: number;
}

interface GstHealthCheckSectionProps {
  period?: string;
  gstin?: string;
  issues: GstIssue[];
  reconciliationStatus: {
    matchedCount: number;
    unmatchedCount: number;
    differencePaise: number;
  };
  reconRows?: Gstr2bRecord[];
  comparison?: GstComparisonResult | null;
  onImport2bRecords?: (records: ParsedGstr2bRecord[]) => Promise<void> | void;
  onRunReconcile?: () => void;
  onRepairGstLines?: () => void;
  onRepairSingleVoucher?: (voucherId: string) => void;
  onOpenVoucher?: (voucherId: string) => void;
  onOpenVarianceDrilldown?: () => void;
  onQuickFixTaxLedger?: (ledgerId: string, rateBp: number) => void;
  onEditLedger?: (ledgerId: string) => void;
  reconcileNote?: string | null;
}

function whyWrongGuidance(issue: GstIssue): { why: string; manualSteps: string } {
  if (issue.checkId === 'GST_LINES_TAX_MISMATCH') {
    return {
      why: 'The tax posted in the accounting entries does not match the GST return breakdown lines (often caused by a taxable freight/packing charge or imported voucher).',
      manualSteps: 'Click "Fix this" to rebuild the GST return lines from the voucher entries without changing accounting totals.',
    };
  }
  if (issue.checkId === 'MISSING_HSN') {
    return {
      why: 'GSTR-1 Table 12 requires valid 4-digit or 6-digit HSN/SAC codes for goods and services.',
      manualSteps: 'Open Masters > Stock Items (or Statutory Packs > Bulk HSN Re-map) and assign the HSN code.',
    };
  }
  if (issue.checkId === 'LARGE_SALE_UNREGISTERED') {
    return {
      why: 'B2B invoices require the buyer 15-digit GSTIN so the buyer can claim ITC in GSTR-2B.',
      manualSteps: 'Open the party ledger and enter their 15-digit GSTIN if they are registered.',
    };
  }
  return {
    why: 'This discrepancy can cause mismatches between your books and the GST portal return tables.',
    manualSteps: 'Open the referenced voucher or ledger and verify the tax rate, place of supply, and GSTIN.',
  };
}

export const GstHealthCheckSection: React.FC<GstHealthCheckSectionProps> = ({
  period = '',
  gstin = '',
  issues,
  reconciliationStatus,
  reconRows = [],
  comparison,
  onImport2bRecords,
  onRunReconcile,
  onRepairGstLines,
  onRepairSingleVoucher,
  onOpenVoucher,
  onOpenVarianceDrilldown,
  onQuickFixTaxLedger,
  onEditLedger,
  reconcileNote,
}) => {
  const [expandedWhy, setExpandedWhy] = useState<Record<number, boolean>>({});
  const hasMismatch = reconciliationStatus.differencePaise > 0;
  const hasRepairableLines = issues.some((i) => i.repairable || i.checkId === 'GST_LINES_TAX_MISMATCH');

  const errorCount = issues.filter((i) => i.severity === 'ERROR').length;
  const warnCount = issues.filter((i) => i.severity === 'WARNING').length;
  const infoCount = issues.filter((i) => i.severity === 'INFO').length;

  return (
    <div className="space-y-4">
      <GstAuditComparisonCard comparison={comparison} onOpenVarianceDrilldown={onOpenVarianceDrilldown} />

      <div className="bg-surface border border-line rounded p-4 shadow space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
          <div className="flex items-center space-x-2">
            <FileCheck2 className="w-5 h-5 text-accent" />
            <h4 className="text-xs font-bold text-fg uppercase">
              GSTR-2B Match with Purchase Register
            </h4>
          </div>
          {onImport2bRecords && (
            <div className="flex items-center gap-2 text-xs">
              <Gstr2bImportButton
                period={period}
                gstin={gstin}
                label="Import 2B (JSON / Excel / CSV)"
                onConfirmImport={(recs) => onImport2bRecords(recs)}
              />
              {onRunReconcile && (
                <button
                  type="button"
                  onClick={onRunReconcile}
                  className="px-3 py-1.5 rounded border border-line bg-app text-fg font-semibold flex items-center gap-1.5 hover:border-accent"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Re-run Match</span>
                </button>
              )}
            </div>
          )}
        </div>

        {reconcileNote && (
          <div role="status" className="p-2 rounded bg-success/10 border border-success/30 text-success text-xs">
            {reconcileNote}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-app p-2.5 rounded border border-line">
            <span className="text-fg-muted">Matched Purchases:</span>
            <div className="text-base font-bold text-success tabular-nums mt-1">
              {reconciliationStatus.matchedCount} Vouchers
            </div>
          </div>
          <div className="bg-app p-2.5 rounded border border-line">
            <span className="text-fg-muted">Unmatched / Pending in 2B:</span>
            <div className="text-base font-bold text-accent tabular-nums mt-1">
              {reconciliationStatus.unmatchedCount} Vouchers
            </div>
          </div>
          <div className="bg-app p-2.5 rounded border border-line">
            <span className="text-fg-muted">Mismatch ITC Risk:</span>
            <div className={`text-base font-bold tabular-nums mt-1 ${hasMismatch ? 'text-danger' : 'text-success'}`}>
              {formatPaise(reconciliationStatus.differencePaise)}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-line rounded p-4 shadow space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-success" />
            <h4 className="text-xs font-bold text-fg uppercase">GST Health Checks</h4>
            <span className="px-2 py-0.5 rounded bg-danger/10 text-danger text-[11px] font-semibold">
              Errors: {errorCount}
            </span>
            <span className="px-2 py-0.5 rounded bg-warning/10 text-warning text-[11px] font-semibold">
              Warnings: {warnCount}
            </span>
            <span className="px-2 py-0.5 rounded bg-surface-subtle text-fg-muted text-[11px]">
              Info: {infoCount}
            </span>
          </div>
          {onRepairGstLines && hasRepairableLines && (
            <button
              type="button"
              onClick={onRepairGstLines}
              className="px-3 py-1 rounded bg-accent text-accent-fg text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Fix All Tax Classification Mismatches</span>
            </button>
          )}
        </div>

        <div className="space-y-2 text-xs">
          {issues.length === 0 ? (
            <div className="flex items-center space-x-2 text-success p-3 bg-app rounded border border-success/40">
              <CheckCircle className="w-5 h-5 shrink-0" />
              <span>All GST checks passed for this period.</span>
            </div>
          ) : (
            issues.map((issue, idx) => {
              const guide = whyWrongGuidance(issue);
              const isOpenWhy = Boolean(expandedWhy[idx]);
              return (
                <div
                  key={idx}
                  className={`p-3 rounded border space-y-2 ${
                    issue.severity === 'ERROR'
                      ? 'bg-app border-danger/50'
                      : 'bg-app border-line'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start space-x-2.5">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          issue.severity === 'ERROR' ? 'text-danger' : 'text-warning'
                        }`}
                      />
                      <div>
                        <div className="font-bold text-fg">
                          [{issue.severity}] {issue.title} ({issue.count})
                        </div>
                        <div className="text-[11px] text-fg-muted mt-0.5">{issue.description}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {issue.voucherId && onOpenVoucher && (
                        <button
                          type="button"
                          onClick={() => onOpenVoucher(issue.voucherId!)}
                          className="px-2.5 py-1 rounded border border-line bg-surface text-fg text-[11px] font-semibold inline-flex items-center gap-1 hover:border-accent"
                        >
                          <ExternalLink className="w-3 h-3" /> Open voucher
                        </button>
                      )}
                      {issue.voucherId && (issue.repairable || issue.checkId === 'GST_LINES_TAX_MISMATCH') && onRepairSingleVoucher && (
                        <button
                          type="button"
                          onClick={() => onRepairSingleVoucher(issue.voucherId!)}
                          className="px-2.5 py-1 rounded bg-accent text-accent-fg text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Wrench className="w-3 h-3" /> Fix this
                        </button>
                      )}
                      {issue.ledgerId && issue.suggestedRateBp && onQuickFixTaxLedger && (
                        <button
                          type="button"
                          onClick={() => onQuickFixTaxLedger(issue.ledgerId!, issue.suggestedRateBp!)}
                          className="px-2.5 py-1 rounded bg-accent text-accent-fg text-[11px] font-bold"
                        >
                          Set {Math.round(issue.suggestedRateBp / 100)}%
                        </button>
                      )}
                      {issue.ledgerId && onEditLedger && (
                        <button
                          type="button"
                          onClick={() => onEditLedger(issue.ledgerId!)}
                          className="px-2.5 py-1 rounded border border-line bg-surface text-fg text-[11px] font-semibold"
                        >
                          Edit Ledger
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedWhy((p) => ({ ...p, [idx]: !p[idx] }))}
                        className="px-2 py-1 rounded text-fg-muted hover:text-fg text-[11px] inline-flex items-center gap-1"
                      >
                        <HelpCircle className="w-3 h-3" /> Why is this wrong?
                      </button>
                    </div>
                  </div>

                  {isOpenWhy && (
                    <div className="p-2 rounded bg-surface border border-line text-[11px] text-fg-muted space-y-1">
                      <div><strong className="text-fg">Why:</strong> {guide.why}</div>
                      <div><strong className="text-fg">How to resolve:</strong> {guide.manualSteps}</div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
