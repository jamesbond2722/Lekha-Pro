import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, MinusCircle, Truck } from 'lucide-react';
import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import { useApp } from '../../context/AppContext';
import { gstService } from '../../services/gstService';
import { VoucherEwayTransportFields } from './VoucherEwayTransportFields';
import { useGstApplicability } from '../gst/useGstApplicability';
import { EinvoiceReadinessPanel } from '../gst/EinvoiceReadinessPanel';
import { EwayReadinessPanel } from '../gst/EwayReadinessPanel';
import { AlterMasterModal } from '../masters/AlterMasterModal';
import { VoucherIrnLockBanner } from './VoucherIrnLockBanner';
import { evaluateEinvoiceApplicability } from '../../../electron/engine/gst/einvoiceApplicabilityAdvisor';
import { checkEinvoiceReadiness } from '../../../electron/engine/gst/einvoiceReadinessChecker';
import type { EinvoiceFixScreen } from '../../../electron/engine/gst/einvoiceTypes';
import { evaluateEwayApplicability } from '../../../electron/engine/gst/ewayApplicabilityAdvisor';
import { checkEwayReadiness } from '../../../electron/engine/gst/ewayReadinessChecker';
import type { EwayFixScreen } from '../../../electron/engine/gst/ewayTypes';
import { buildVoucherEinvoiceInputs } from './voucherEinvoiceHelper';
import { buildVoucherEwayInputs } from './voucherEwayHelper';
import type { VoucherFormReturn } from './useVoucherForm';

export const VoucherDispatchSection: React.FC<{ form: VoucherFormReturn }> = ({ form }) => {
  const { setIsCompanyModalOpen, openTab, refreshData, openVoucherModal } = useApp();
  const [ewayExpanded, setEwayExpanded] = useState(
    Boolean(form.transporterId || form.vehicleNumber || form.ewayBillNo)
  );
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [fixPartyOpen, setFixPartyOpen] = useState(false);

  const gstApp = useGstApplicability(form.activeCompany?.gstin, form.voucherDate || '2026-12-11');

  const { advisorDecision, readiness, ewayDecision, ewayReadiness } = useMemo(() => {
    const { factInput, payloadInput } = buildVoucherEinvoiceInputs(form);
    const { advisorInput: ewAdvIn, payloadInput: ewPayIn } = buildVoucherEwayInputs(form);
    const thMap: Record<string, number> = {};
    for (const r of gstApp.thresholds) thMap[r.key] = r.valuePaiseOrInt;
    const decision = evaluateEinvoiceApplicability(gstApp.profile, factInput, thMap);
    const readyRes = decision.status === 'NOT_REQUIRED' ? null : checkEinvoiceReadiness(payloadInput);
    const ewDec = evaluateEwayApplicability(ewAdvIn, thMap);
    const ewReady = ewDec.status === 'NOT_REQUIRED' || ewDec.status === 'OPTIONAL' ? null : checkEwayReadiness(ewPayIn);
    return { advisorDecision: decision, readiness: readyRes, ewayDecision: ewDec, ewayReadiness: ewReady };
  }, [form, gstApp.profile, gstApp.thresholds]);

  const isNotNeeded = advisorDecision.status === 'NOT_REQUIRED';
  const isReady = !isNotNeeded && Boolean(readiness?.ready);
  const canDownloadEinvoice = Boolean(form.editingVoucherId) && isReady && !exporting;

  const partyLedger = form.ledgers?.find((l) => l.id === form.partyLedgerId) || null;
  const existingVoucher = form.editingVoucherId
    ? form.vouchers?.find((v) => v.id === form.editingVoucherId)
    : undefined;
  const activeIrn = String(existingVoucher?.irn || '').trim();
  const isIrnLocked = Boolean(activeIrn) && !existingVoucher?.isCancelled;

  const handleFixEwayProblem = (screen: EwayFixScreen) => {
    if (screen === 'transport_details') {
      setEwayExpanded(true);
      return;
    }
    handleFixProblem(screen);
  };

  const handleFixProblem = (screen: EinvoiceFixScreen) => {
    if (screen === 'company_profile') {
      setIsCompanyModalOpen(true);
    } else if (screen === 'gst_setup') {
      openTab?.('gstHub', 'GST Returns');
    } else if (screen === 'party_master' && partyLedger) {
      setFixPartyOpen(true);
    } else if (screen === 'stock_item') {
      openTab?.('masters', 'Masters');
    } else {
      document.getElementById('voucher-body-area')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDownloadEinvoiceJson = async () => {
    if (!form.editingVoucherId || !canDownloadEinvoice) return;
    setExportError(null);
    setExportSuccess(null);
    setExporting(true);
    try {
      const exported = await gstService.exportEinvoiceJson(form.editingVoucherId, form.voucherDate);
      await saveTextFileWithPicker({
        suggestedFileName: exported.suggestedFileName,
        content: exported.jsonText,
        category: 'gst_returns',
        mimeType: 'application/json',
        title: 'Save Form GST INV-01 v1.1 JSON',
        filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
      });
      setExportSuccess(`Verified & exported ${exported.suggestedFileName}`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadEwayJson = async () => {
    if (!form.editingVoucherId) return;
    setExportError(null);
    setExportSuccess(null);
    try {
      const exported = await gstService.exportEwayJson(form.editingVoucherId);
      await saveTextFileWithPicker({
        suggestedFileName: exported.suggestedFileName,
        content: exported.jsonText,
        category: 'gst_returns',
        mimeType: 'application/json',
        title: 'Save NIC E-Way Bill Part-A JSON',
        filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
      });
      setExportSuccess(`Verified & exported ${exported.suggestedFileName}`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateLinkedCreditNote = () => {
    if (!existingVoucher || !openVoucherModal) return;
    openVoucherModal('Credit Note', undefined, {
      partyLedgerId: existingVoucher.partyLedgerId,
      referenceNo: existingVoucher.voucherNumber,
      referenceDate: existingVoucher.date,
      narration: `Credit Note against IRN Invoice #${existingVoucher.voucherNumber}`
    } as any);
  };

  return (
    <div className="bg-surface rounded-xl border border-line px-4 py-3 text-xs shadow-sm space-y-2.5">
      {isIrnLocked && form.editingVoucherId && (
        <VoucherIrnLockBanner
          voucherId={form.editingVoucherId}
          irn={activeIrn}
          irnAckNo={existingVoucher?.irnAckNo}
          irnAckDate={existingVoucher?.irnAckDate}
          onCreateLinkedCreditNote={handleCreateLinkedCreditNote}
          onCancelled={async () => {
            setExportSuccess('IRN and invoice cancelled and logged to Audit Trail.');
            await refreshData?.();
          }}
          onError={(msg) => setExportError(msg)}
        />
      )}
      {/* Always-visible e-Invoice Status Chip + Export Action Bar (never hidden in a collapsed box) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-fg">e-Invoice (IRN):</span>
          {isNotNeeded ? (
            <span
              data-testid="einvoice-status-chip"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-app border border-line text-fg-secondary font-semibold"
            >
              <MinusCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Not needed</span>
            </span>
          ) : isReady ? (
            <span
              data-testid="einvoice-status-chip"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success/10 text-success font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Ready</span>
            </span>
          ) : (
            <span
              data-testid="einvoice-status-chip"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger/10 text-danger font-semibold"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Missing details</span>
            </span>
          )}

          {isNotNeeded && (
            <span className="text-fg-muted">
              {advisorDecision.reason} ({advisorDecision.ruleRef})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isNotNeeded && (
            <button
              type="button"
              tabIndex={-1}
              disabled={!canDownloadEinvoice}
              onClick={() => void handleDownloadEinvoiceJson()}
              title={
                !form.editingVoucherId
                  ? 'Save the voucher first before exporting e-Invoice JSON'
                  : !isReady
                    ? 'Fix missing details below before exporting e-Invoice JSON'
                    : 'Export verified Form GST INV-01 v1.1 JSON'
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Validating…' : 'Export E-Invoice JSON'}</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={() => setEwayExpanded((v) => !v)}
            className="flex items-center gap-1.5 font-semibold text-fg-secondary hover:text-accent transition"
          >
            <Truck className="w-3.5 h-3.5 text-accent" />
            <span>Transport / E-Way ({ewayExpanded ? 'Hide' : 'Show'})</span>
          </button>

          {form.editingVoucherId && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => void handleDownloadEwayJson()}
              className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export E-Way JSON</span>
            </button>
          )}
        </div>
      </div>

      {/* Always-visible E-Way Bill Status Chip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/60">
        <span className="font-bold text-fg">E-Way Bill:</span>
        {ewayDecision.status === 'NOT_REQUIRED' || ewayDecision.status === 'OPTIONAL' ? (
          <span data-testid="eway-status-chip" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-app border border-line text-fg-secondary font-semibold">
            <MinusCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Not needed</span>
          </span>
        ) : ewayReadiness?.ready ? (
          <span data-testid="eway-status-chip" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success/10 text-success font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Ready</span>
          </span>
        ) : (
          <span data-testid="eway-status-chip" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger/10 text-danger font-semibold">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Missing details</span>
          </span>
        )}
        <span className="text-fg-muted">{ewayDecision.reason} ({ewayDecision.ruleRef})</span>
      </div>

      {/* Visible Readiness Checker Lists whenever details are missing/invalid */}
      {!isNotNeeded && readiness && !readiness.ready && (
        <EinvoiceReadinessPanel result={readiness} onFixProblem={handleFixProblem} />
      )}
      {ewayReadiness && !ewayReadiness.ready && (
        <EwayReadinessPanel result={ewayReadiness} onFixProblem={handleFixEwayProblem} />
      )}

      {exportError && (
        <div role="alert" className="p-2 rounded bg-danger/10 border border-danger/40 text-danger font-medium">
          {exportError}
        </div>
      )}
      {exportSuccess && (
        <div role="status" className="p-2 rounded bg-app border border-line text-success font-medium">
          {exportSuccess}
        </div>
      )}

      {ewayExpanded && (
        <VoucherEwayTransportFields
          form={form}
          onSaved={(msg) => {
            setExportError(null);
            setExportSuccess(msg);
            void refreshData?.();
          }}
          onError={(msg) => {
            setExportSuccess(null);
            setExportError(msg);
          }}
        />
      )}

      <AlterMasterModal
        isOpen={fixPartyOpen}
        ledgerToEdit={partyLedger}
        onClose={() => setFixPartyOpen(false)}
        onSaved={() => {
          setFixPartyOpen(false);
          void refreshData?.();
        }}
      />
    </div>
  );
};
