import React from 'react';
import { GstBooksTieOutCard } from './GstBooksTieOutCard';
import { GstHealthCheckSection } from './GstHealthCheckSection';
import { GstEinvoiceQueueSection } from './GstEinvoiceQueueSection';
import { formatPaise } from '../../utils/formatters';
import { downloadJsonFile } from './gstHubMapper';
import { formatPeriodLabel } from '../../shared/periodLabels';
import type { ReconcileResult } from '../../../electron/engine/gst/gstAccountingReconcileEngine';
type GstAuditComparison = any;
type GstHealthIssue = any;
type Gstr2bReconciliationRow = any;

interface GstMismatchesSectionProps {
  periodMonth: string;
  filingPeriod: string;
  gstin: string;
  currentDate: string;
  tieOutResult: ReconcileResult | null;
  is2bImported: boolean;
  issues: GstHealthIssue[];
  reconStatus: any;
  reconRows: Gstr2bReconciliationRow[];
  comparison: GstAuditComparison | null;
  reconcileNote: string | null;
  onImport2bFile: (file: File) => Promise<void>;
  onRunReconcile: () => Promise<void>;
  onRepairGstLines: () => Promise<void>;
  onOpenVoucher: (voucherId: string) => void;
  onOpenVarianceDrilldown: () => void;
  onQuickFixTaxLedger: (ledgerId: string, rateBp: number) => Promise<void>;
  onEditLedger: (ledgerId: string) => void;
  onRefresh: () => void;
  onError: (msg: string) => void;
}

/**
 * Phase P7: Extracted from GstHubView.tsx (was 375 lines).
 * Replaces nested sub-tabs with clear stacked in-page sections:
 *   1. Books <-> GST Tie-Out (with separate taxable/tax variance & Pending 2B state)
 *   2. 2B Reconciliation & Diagnostic Checks
 *   3. E-Invoice & E-Way Dispatch Queue
 */
export const GstMismatchesSection: React.FC<GstMismatchesSectionProps> = ({
  periodMonth,
  filingPeriod,
  gstin,
  currentDate,
  tieOutResult,
  is2bImported,
  issues,
  reconStatus,
  reconRows,
  comparison,
  reconcileNote,
  onImport2bFile,
  onRunReconcile,
  onRepairGstLines,
  onOpenVoucher,
  onOpenVarianceDrilldown,
  onQuickFixTaxLedger,
  onEditLedger,
  onRefresh,
  onError
}) => (
  <div className="space-y-4">
    {tieOutResult && (
      <GstBooksTieOutCard
        period={formatPeriodLabel(periodMonth)}
        result={tieOutResult}
        formatPaise={formatPaise}
        is2bImported={is2bImported}
        onInspectVouchers={onOpenVarianceDrilldown}
      />
    )}

    <section className="space-y-2">
      <h3 className="text-sm font-bold text-fg uppercase tracking-wide">
        GSTR-2B Reconciliation &amp; Health Checks ({issues.length})
      </h3>
      <GstHealthCheckSection
        period={filingPeriod}
        gstin={gstin}
        issues={issues}
        reconciliationStatus={reconStatus}
        reconRows={reconRows}
        comparison={comparison}
        onImport2bRecords={async (recs) => {
          const synthetic = new File([JSON.stringify(recs)], 'gstr2b.json', { type: 'application/json' });
          await onImport2bFile(synthetic);
        }}
        onRunReconcile={() => void onRunReconcile()}
        onRepairGstLines={() => void onRepairGstLines()}
        onRepairSingleVoucher={async (vid) => {
          const { gstService } = await import('../../services/gstService');
          await gstService.repairSingleVoucherLines(vid);
          onRefresh();
        }}
        onOpenVoucher={onOpenVoucher}
        onOpenVarianceDrilldown={onOpenVarianceDrilldown}
        onQuickFixTaxLedger={onQuickFixTaxLedger}
        onEditLedger={onEditLedger}
        reconcileNote={reconcileNote}
      />
    </section>

    <section className="space-y-2">
      <h3 className="text-sm font-bold text-fg uppercase tracking-wide">
        E-Invoice &amp; E-Way Dispatch Queue ({comparison?.dispatchQueue.length || 0})
      </h3>
      <GstEinvoiceQueueSection
        queue={comparison?.dispatchQueue || []}
        defaultDate={currentDate}
        onDownloadJson={(filename, data) => downloadJsonFile(filename, JSON.stringify(data, null, 2))}
        onRefresh={onRefresh}
        onError={onError}
      />
    </section>
  </div>
);
