import React, { useMemo, useState } from 'react';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';
import type { ChequeItem } from './ChequeRegisterSection';
import type { PaymentAdviceData } from '../../../electron/engine/banking/paymentAdviceEngine';
import { AlertTriangle, Printer, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

interface LedgerOption {
  id: string;
  name: string;
}

interface ChequeBounceModalProps {
  cheque: ChequeItem;
  ledgers: LedgerOption[];
  onClose: () => void;
  onConfirm: (opts: {
    reason: string;
    bounceChargesPaise?: number;
    bankChargesLedgerId?: string;
    autoReverseVoucher?: boolean;
  }) => Promise<void>;
}

const BOUNCE_REASONS = [
  'Insufficient Funds',
  'Signature Mismatch',
  'Payment Stopped by Drawer',
  'Exceeds Arrangement',
  'Stale / Outdated Cheque'
];

export const ChequeBounceModal: React.FC<ChequeBounceModalProps> = ({
  cheque,
  ledgers,
  onClose,
  onConfirm
}) => {
  const chargeCandidates = useMemo(() => {
    const preferred = ledgers.filter((l) => /charge|fee|bank|expense|interest/i.test(l.name));
    return preferred.length > 0 ? preferred : ledgers;
  }, [ledgers]);

  const [reason, setReason] = useState(BOUNCE_REASONS[0]);
  const [chargesRupees, setChargesRupees] = useState('');
  const [chargesLedgerId, setChargesLedgerId] = useState(chargeCandidates[0]?.id || '');
  const [autoReverseVoucher, setAutoReverseVoucher] = useState(Boolean(cheque.voucherId));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chargesPaise = Math.round(parseFloat(chargesRupees || '0') * 100);
    setSaving(true);
    try {
      await onConfirm({
        reason: reason.trim() || 'Bounced',
        bounceChargesPaise: chargesPaise > 0 ? chargesPaise : undefined,
        bankChargesLedgerId: chargesPaise > 0 ? chargesLedgerId : undefined,
        autoReverseVoucher
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel={`Record Cheque Bounce — #${cheque.chequeNo}`}
      maxWidthClass="max-w-md"
      panelClassName="border-danger rounded-lg"
    >
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-danger uppercase font-mono flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            <span>Record Cheque Bounce — #{cheque.chequeNo}</span>
          </h3>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg"><X className="w-4 h-4" /></button>
        </div>

        <div className="bg-app border border-line rounded p-2.5 text-xs space-y-1">
          <div className="flex justify-between"><span className="text-fg-muted">Payee</span><span className="font-semibold text-fg">{cheque.payee}</span></div>
          <div className="flex justify-between"><span className="text-fg-muted">Amount</span><span className="font-mono font-bold text-fg">{formatPaise(cheque.amountPaise)}</span></div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-fg-muted mb-1">Return / Bounce Reason *</label>
            <input
              type="text"
              autoFocus
              list="bounce-reasons-list"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-app border border-line p-2 rounded text-fg"
            />
            <datalist id="bounce-reasons-list">
              {BOUNCE_REASONS.map((r) => <option key={r} value={r} />)}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-fg-muted mb-1">Bank Bounce Charges (₹)</label>
              <NumericTextInput
                maxDecimals={2}
                placeholder="0.00"
                value={chargesRupees}
                onChange={(e) => setChargesRupees(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-fg-muted mb-1">Charges Ledger</label>
              <select
                value={chargesLedgerId}
                onChange={(e) => setChargesLedgerId(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded text-fg"
              >
                {chargeCandidates.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2 bg-app border border-line p-2.5 rounded cursor-pointer">
            <input
              type="checkbox"
              checked={autoReverseVoucher}
              disabled={!cheque.voucherId}
              onChange={(e) => setAutoReverseVoucher(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-fg-muted">
              {cheque.voucherId
                ? 'Automatically post reversal Journal voucher against linked bank & party ledger.'
                : 'No linked payment voucher (status & bank charges only).'}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 bg-app border border-line text-fg rounded font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 bg-app border border-danger text-danger font-bold rounded hover:bg-surface">
              {saving ? 'Recording...' : 'Confirm Bounce'}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

interface PaymentAdviceModalProps {
  advice: PaymentAdviceData;
  onClose: () => void;
}

export const PaymentAdviceModal: React.FC<PaymentAdviceModalProps> = ({ advice, onClose }) => {
  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel="Payment Advice / Remittance Note"
      maxWidthClass="max-w-2xl"
      panelClassName="border-accent rounded-lg print:border-none print:shadow-none"
    >
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h3 className="text-base font-bold text-accent uppercase font-mono">Payment Advice / Remittance Note</h3>
            <p className="text-xs text-fg-muted">{advice.companyName || 'LekhaPro Business'} {advice.companyGstin ? `• GSTIN: ${advice.companyGstin}` : ''}</p>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg print:hidden"><X className="w-4 h-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs bg-app border border-line rounded p-3">
          <div className="space-y-1">
            <div className="text-fg-muted uppercase font-mono">Beneficiary / Vendor</div>
            <div className="text-sm font-bold text-fg">{advice.partyName}</div>
            <div>Bank: {advice.partyBankName || '—'}</div>
            <div className="font-mono">A/c No: {advice.partyAccountNo || '—'} • IFSC: {advice.partyIfsc || '—'}</div>
          </div>
          <div className="space-y-1 text-right">
            <div className="text-fg-muted uppercase font-mono">Remittance Details</div>
            <div className="font-mono font-bold text-fg">Voucher: {advice.voucherNumber} ({advice.voucherType})</div>
            <div className="font-mono">Date: {advice.date}</div>
            <div>Bank: {advice.bankLedgerName || '—'} {advice.chequeNo ? `• Ref/Chq: ${advice.chequeNo}` : ''}</div>
          </div>
        </div>

        <table className="w-full text-xs border border-line border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2 border-r border-line text-left">Particulars / Bill Reference</th>
              <th className="p-2 border-r border-line text-center w-24">Ref Type</th>
              <th className="p-2 text-right w-32">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {advice.bills && advice.bills.length > 0 ? (
              advice.bills.map((b, idx) => (
                <tr key={idx}>
                  <td className="p-2 border-r border-line font-semibold">{b.refName}</td>
                  <td className="p-2 border-r border-line text-center font-mono">{b.refType}</td>
                  <td className="p-2 text-right font-mono font-bold">{formatPaise(b.amountPaise)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="p-2 border-r border-line">On Account / Direct Remittance ({advice.narration || advice.voucherNumber})</td>
                <td className="p-2 border-r border-line text-center font-mono">Payment</td>
                <td className="p-2 text-right font-mono font-bold">{formatPaise(advice.amountPaise)}</td>
              </tr>
            )}
          </tbody>
          <tfoot className="bg-app border-t border-line font-bold">
            <tr>
              <td colSpan={2} className="p-2 border-r border-line text-right uppercase font-mono">Total Remitted</td>
              <td className="p-2 text-right font-mono text-accent text-sm">{formatPaise(advice.amountPaise)}</td>
            </tr>
          </tfoot>
        </table>

        <div className="text-xs text-fg bg-app border border-line rounded p-2.5">
          <span className="text-fg-muted font-semibold">Amount in Words: </span>
          <span className="font-semibold">{numberToIndianWords(advice.amountPaise)}</span>
        </div>

        <div className="flex justify-end gap-2 pt-1 print:hidden">
          <button type="button" onClick={onClose} className="px-3 py-1.5 bg-app border border-line text-fg rounded text-xs font-semibold">Close</button>
          <button type="button" onClick={() => window.print()} className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded text-xs flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            <span>Print Payment Advice</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
