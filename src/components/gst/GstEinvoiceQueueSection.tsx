import React, { useState } from 'react';
import { Download, FileCheck2, QrCode, Truck } from 'lucide-react';
import { gstService } from '../../services/gstService';
import { formatPaise } from '../../utils/formatters';
import type { GstComparisonResult } from '../../../electron/engine/gst/gstReconciliationEngine';

interface Props {
  queue: GstComparisonResult['dispatchQueue'];
  defaultDate: string;
  onDownloadJson: (filename: string, data: any) => void;
  onRefresh: () => void;
  onError: (msg: string) => void;
}

export const GstEinvoiceQueueSection: React.FC<Props> = ({
  queue,
  defaultDate,
  onDownloadJson,
  onRefresh,
  onError
}) => {
  const [irnTarget, setIrnTarget] = useState<{ id: string; no: string } | null>(null);
  const [irnVal, setIrnVal] = useState('');
  const [ackNo, setAckNo] = useState('');
  const [ackDate, setAckDate] = useState(defaultDate);

  const [ewbTarget, setEwbTarget] = useState<{ id: string; no: string } | null>(null);
  const [ewbNo, setEwbNo] = useState('');
  const [ewbDate, setEwbDate] = useState(defaultDate);

  const handleSaveIrn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!irnTarget || !irnVal.trim()) return;
    try {
      await gstService.recordEinvoiceResponse({
        voucherId: irnTarget.id,
        irn: irnVal.trim(),
        ackNo: ackNo.trim() || undefined,
        ackDate: ackDate || undefined
      });
      setIrnTarget(null);
      setIrnVal('');
      setAckNo('');
      onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Could not save IRN response.');
    }
  };

  const handleSaveEwb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ewbTarget || !ewbNo.trim()) return;
    try {
      await gstService.recordEwayDetails({
        voucherId: ewbTarget.id,
        ewayBillNo: ewbNo.trim(),
        ewayBillDate: ewbDate || defaultDate
      });
      setEwbTarget(null);
      setEwbNo('');
      onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Could not save E-Way Bill number.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-surface border border-line rounded p-3 flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-accent" />
          <div>
            <h3 className="font-bold text-fg font-mono uppercase">E-Invoice (IRN) &amp; E-Way Bill Queue</h3>
            <p className="text-fg-muted">
              Generate NIC IRP JSON &amp; E-Way Bill JSON directly from posted Sales, Credit Notes &amp; Debit Notes
            </p>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-app border-b border-line font-mono text-fg-muted uppercase">
              <tr>
                <th className="p-2.5">Invoice #</th>
                <th className="p-2.5">Party &amp; GSTIN</th>
                <th className="p-2.5 text-right">Amount</th>
                <th className="p-2.5">E-Invoice Status</th>
                <th className="p-2.5">E-Way Status</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {queue.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-fg-muted">No Sales or Notes found in this month.</td></tr>
              ) : (
                queue.map((q) => (
                  <tr key={q.id} className="hover:bg-app/50">
                    <td className="p-2.5">
                      <div className="font-mono font-bold text-accent">{q.voucherNumber}</div>
                      <div className="text-[11px] font-mono text-fg-muted">{q.voucherType} • {q.date}</div>
                    </td>
                    <td className="p-2.5">
                      <div className="font-semibold text-fg">{q.partyName}</div>
                      <div className="text-[11px] font-mono text-fg-muted">{q.partyGstin || 'Unregistered (B2C)'}</div>
                    </td>
                    <td className="p-2.5 text-right font-num font-bold">{formatPaise(q.totalPaise)}</td>
                    <td className="p-2.5 font-mono">
                      {q.irn ? (
                        <span className="text-success font-bold" title={q.irn}>IRN Saved ({q.irn.slice(0, 12)}…)</span>
                      ) : q.einvoiceEligible ? (
                        <span className="text-warning font-semibold">Pending IRN (B2B)</span>
                      ) : (
                        <span className="text-fg-muted">Not Req (B2C)</span>
                      )}
                    </td>
                    <td className="p-2.5 font-mono">
                      {q.ewayBillNo ? (
                        <span className="text-success font-bold">EWB: {q.ewayBillNo}</span>
                      ) : q.ewayEligible ? (
                        <span className="text-warning font-semibold">Above Threshold</span>
                      ) : (
                        <span className="text-fg-muted">Optional</span>
                      )}
                    </td>
                    <td className="p-2.5 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void gstService.generateEinvoice(q.id).then((d) => onDownloadJson(`eInvoice_${q.voucherNumber}.json`, d)).catch((err) => onError(err?.message))}
                        className="px-2 py-1 rounded bg-app border border-line hover:border-accent text-fg font-mono inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3 text-accent" />
                        <span>IRN JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIrnTarget({ id: q.id, no: q.voucherNumber })}
                        className="px-2 py-1 rounded bg-app border border-accent text-accent font-mono font-bold inline-flex items-center gap-1"
                      >
                        <FileCheck2 className="w-3 h-3" />
                        <span>{q.irn ? 'Update IRN' : 'Record IRN'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void gstService.generateEwayBill(q.id).then((d) => onDownloadJson(`EWayBill_${q.voucherNumber}.json`, d)).catch((err) => onError(err?.message))}
                        className="px-2 py-1 rounded bg-app border border-line hover:border-accent text-fg font-mono inline-flex items-center gap-1"
                      >
                        <Truck className="w-3 h-3 text-accent" />
                        <span>EWB JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEwbTarget({ id: q.id, no: q.voucherNumber })}
                        className="px-2 py-1 rounded bg-app border border-line text-fg-muted hover:text-fg font-mono"
                      >
                        Save EWB #
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {irnTarget && (
        <form onSubmit={handleSaveIrn} className="bg-surface border border-accent rounded p-3 space-y-2">
          <div className="font-mono font-bold text-accent uppercase">Record E-Invoice IRN for {irnTarget.no}</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input type="text" required value={irnVal} onChange={(e) => setIrnVal(e.target.value)} placeholder="64-character IRN *" className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
            <input type="text" value={ackNo} onChange={(e) => setAckNo(e.target.value)} placeholder="Ack Number" className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
            <input type="date" aria-label="Acknowledgement date" value={ackDate} onChange={(e) => setAckDate(e.target.value)} className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIrnTarget(null)} className="px-3 py-1 rounded border border-line">Cancel</button>
            <button type="submit" className="px-3 py-1 rounded bg-accent text-accent-fg font-bold">Save IRN</button>
          </div>
        </form>
      )}

      {ewbTarget && (
        <form onSubmit={handleSaveEwb} className="bg-surface border border-accent rounded p-3 space-y-2">
          <div className="font-mono font-bold text-accent uppercase">Record E-Way Bill No for {ewbTarget.no}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input type="text" required value={ewbNo} onChange={(e) => setEwbNo(e.target.value)} placeholder="12-digit EWB No *" className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
            <input type="date" aria-label="EWB date" value={ewbDate} onChange={(e) => setEwbDate(e.target.value)} className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEwbTarget(null)} className="px-3 py-1 rounded border border-line">Cancel</button>
            <button type="submit" className="px-3 py-1 rounded bg-accent text-accent-fg font-bold">Save E-Way Bill</button>
          </div>
        </form>
      )}
    </div>
  );
};
