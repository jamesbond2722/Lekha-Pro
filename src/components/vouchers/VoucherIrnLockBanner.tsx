import React, { useState } from 'react';
import { FileMinus, Lock, ShieldX } from 'lucide-react';
import { gstService } from '../../services/gstService';

interface VoucherIrnLockBannerProps {
  voucherId: string;
  irn: string;
  irnAckNo?: string;
  irnAckDate?: string;
  onCreateLinkedCreditNote: () => void;
  onCancelled: () => Promise<void>;
  onError: (msg: string) => void;
}

export const VoucherIrnLockBanner: React.FC<VoucherIrnLockBannerProps> = ({
  voucherId,
  irn,
  irnAckNo,
  irnAckDate,
  onCreateLinkedCreditNote,
  onCancelled,
  onError
}) => {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reasonCode, setReasonCode] = useState<'1' | '2' | '3' | '4'>('2');
  const [reasonText, setReasonText] = useState('');
  const [busy, setBusy] = useState(false);

  const handleConfirmCancel = async () => {
    if (!reasonText.trim()) return;
    setBusy(true);
    try {
      await gstService.cancelEinvoiceIrn({
        voucherId,
        reasonCode,
        reason: reasonText.trim()
      });
      setCancelOpen(false);
      setReasonText('');
      await onCancelled();
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div data-testid="einvoice-irn-lock-banner" className="p-2.5 rounded-lg bg-app border border-accent/40 flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="font-bold text-accent flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>IRN Active — Portal Fields Locked (Ack: {irnAckNo || 'Recorded'})</span>
          </div>
          <div className="font-mono text-[11px] text-fg-secondary break-all">
            IRN: {irn} {irnAckDate ? `• Ack Date: ${irnAckDate}` : ''}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCreateLinkedCreditNote}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface hover:border-accent text-fg font-semibold"
          >
            <FileMinus className="w-3.5 h-3.5 text-accent" />
            <span>Issue Linked Credit Note</span>
          </button>
          <button
            type="button"
            onClick={() => setCancelOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-danger/40 bg-danger/10 text-danger font-semibold"
          >
            <ShieldX className="w-3.5 h-3.5" />
            <span>Cancel IRN (24h Window)</span>
          </button>
        </div>
      </div>

      {cancelOpen && (
        <div className="p-3 rounded-lg bg-app border border-danger/40 space-y-2">
          <div className="font-bold text-danger">Cancel e-Invoice IRN (Allowed within 24 hours of Ack Date)</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <select
              aria-label="IRN Cancellation Reason Code"
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value as any)}
              className="rounded border border-line bg-surface px-2 py-1 text-fg"
            >
              <option value="1">1 - Duplicate Invoice</option>
              <option value="2">2 - Data Entry Mistake</option>
              <option value="3">3 - Order Cancelled</option>
              <option value="4">4 - Others</option>
            </select>
            <input
              type="text"
              aria-label="IRN Cancellation Reason"
              placeholder="Mandatory cancellation reason / remark"
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              className="md:col-span-2 rounded border border-line bg-surface px-2.5 py-1 text-fg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCancelOpen(false)} className="px-2.5 py-1 rounded border border-line bg-surface text-fg">
              Close
            </button>
            <button
              type="button"
              disabled={busy || !reasonText.trim()}
              onClick={() => void handleConfirmCancel()}
              className="px-3 py-1 rounded bg-danger text-accent-fg font-semibold disabled:opacity-40"
            >
              Confirm Cancel IRN
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
