import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Plus, CheckCircle, FileText } from 'lucide-react';

import type { TdsChallanRecord } from '../../../electron/engine/tax/types';
import { formatDualSection, type ResolvedTaxAct } from '../../shared/incomeTaxActMap';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

export interface TdsRecord {
  id: string;
  voucherNo: string;
  date: string;
  partyName: string;
  pan: string;
  section: string;
  grossAmountPaise: number;
  ratePercent: number;
  tdsDeductedPaise: number;
  challanNo?: string;
  isPaid: boolean;
}

interface TdsRegisterSectionProps {
  records: TdsRecord[];
  challans?: TdsChallanRecord[];
  actMode?: ResolvedTaxAct;
  onRecordChallan: (data: {
    challanNo: string;
    bsrCode: string;
    date: string;
    amountPaise: number;
    sectionCode?: string;
    deductionIds?: string[];
  }) => Promise<void>;
}

export const TdsRegisterSection: React.FC<TdsRegisterSectionProps> = ({
  records,
  challans = [],
  actMode = 'both',
  onRecordChallan
}) => {
  const [showChallanModal, setShowChallanModal] = useState(false);
  const [challanNo, setChallanNo] = useState('');
  const [bsrCode, setBsrCode] = useState('');
  const [sectionCode, setSectionCode] = useState('194C');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amountRupees, setAmountRupees] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const unpaidRecords = records.filter((r) => !r.isPaid && r.id.startsWith('tds_ded_'));
  const totalDeducted = records.reduce((acc, r) => acc + r.tdsDeductedPaise, 0);
  const totalChallansPaid = challans.reduce((acc, c) => acc + (c.amount_paise || 0), 0);
  const totalPaid = totalChallansPaid > 0 ? totalChallansPaid : records.filter((r) => r.isPaid).reduce((acc, r) => acc + r.tdsDeductedPaise, 0);
  const totalPayable = Math.max(0, totalDeducted - totalPaid);

  const toggleLinkId = (id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      const sumPaise = unpaidRecords.filter((r) => next.includes(r.id)).reduce((s, r) => s + r.tdsDeductedPaise, 0);
      if (sumPaise > 0) setAmountRupees((sumPaise / 100).toFixed(2));
      return next;
    });
  };

  const handleSubmitChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round(parseFloat(amountRupees || '0') * 100);
    if (!challanNo.trim() || !bsrCode.trim() || paise <= 0) return;

    setIsSubmitting(true);
    try {
      await onRecordChallan({
        challanNo,
        bsrCode,
        date,
        amountPaise: paise,
        sectionCode,
        deductionIds: selectedIds.length > 0 ? selectedIds : undefined
      });
      setShowChallanModal(false);
      setChallanNo('');
      setBsrCode('');
      setAmountRupees('');
      setSelectedIds([]);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary Chips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="bg-surface p-3 rounded border border-line">
          <span className="text-fg-muted font-mono">Total TDS Deducted</span>
          <div className="text-base font-bold font-num text-fg mt-1">{formatPaise(totalDeducted)}</div>
          <span className="text-[11px] text-fg-muted">Current Financial Year</span>
        </div>
        <div className="bg-surface p-3 rounded border border-line">
          <span className="text-success font-mono">Total Deposited (Challan 281)</span>
          <div className="text-base font-bold font-num text-success mt-1">{formatPaise(totalPaid)}</div>
          <span className="text-[11px] text-fg-muted">Deposited to Central Govt</span>
        </div>
        <div className="bg-surface p-3 rounded border border-accent">
          <span className="text-accent font-mono font-bold">TDS Payable (Due by 7th)</span>
          <div className="text-base font-bold font-num text-accent mt-1">{formatPaise(totalPayable)}</div>
          <span className="text-[11px] text-fg-muted">Pending Challan Payment</span>
        </div>
      </div>

      {/* Action Header */}
      <div className="flex justify-between items-center bg-surface p-3 rounded border border-line">
        <div>
          <h3 className="text-xs font-bold text-accent font-mono uppercase">
            TDS Deductions Register & Form 26Q Report
          </h3>
          <p className="text-xs text-fg-muted">Sections 194C (Contractor), 194J (Professional), 194I (Rent), 194H (Commission)</p>
        </div>
        <button
          type="button"
          onClick={() => setShowChallanModal(true)}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition shadow"
        >
          <Plus className="w-4 h-4" />
          <span>Record ITNS 281 Challan</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2 border-r border-line">Date</th>
              <th className="p-2 border-r border-line">Voucher</th>
              <th className="p-2 border-r border-line">Deductee Name</th>
              <th className="p-2 border-r border-line">PAN</th>
              <th className="p-2 border-r border-line">Section</th>
              <th className="p-2 border-r border-line text-right">Gross (₹)</th>
              <th className="p-2 border-r border-line text-center">Rate</th>
              <th className="p-2 border-r border-line text-right">TDS (₹)</th>
              <th className="p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            {records.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-fg-muted space-y-1">
                  <div className="font-semibold text-fg">No TDS deductions recorded yet.</div>
                  <div className="text-[11px]">
                    Open any Purchase, Payment, or Journal voucher and turn on &quot;TDS Deduction&quot; below the entries — it will appear here automatically. If you already deposited tax at the bank, click &quot;Record ITNS 281 Challan&quot; above.
                  </div>
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="hover:bg-surface transition">
                  <td className="p-2 border-r border-line font-mono">{r.date}</td>
                  <td className="p-2 border-r border-line font-mono text-accent">{r.voucherNo}</td>
                  <td className="p-2 border-r border-line font-semibold">{r.partyName}</td>
                  <td className="p-2 border-r border-line font-mono text-fg-muted">
                    {!r.pan || r.pan === 'PANNOTAVBL' ? 'PAN Missing — Update Vendor' : r.pan}
                  </td>
                  <td className="p-2 border-r border-line font-mono text-accent font-bold">{formatDualSection(r.section, actMode)}</td>
                  <td className="p-2 border-r border-line text-right font-num">{formatPaise(r.grossAmountPaise)}</td>
                  <td className="p-2 border-r border-line text-center font-mono">{r.ratePercent}%</td>
                  <td className="p-2 border-r border-line text-right font-num font-bold text-accent">
                    {formatPaise(r.tdsDeductedPaise)}
                  </td>
                  <td className="p-2 text-center">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      r.isPaid ? 'bg-app text-success border border-success' : 'bg-app text-accent border border-accent'
                    }`}>
                      {r.isPaid ? 'PAID' : 'PAYABLE'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ModalShell
        isOpen={showChallanModal}
        onDismiss={() => setShowChallanModal(false)}
        ariaLabel="Record ITNS 281 Challan Deposit"
        maxWidthClass="max-w-md"
        panelClassName="border-accent rounded-lg"
      >
        <div className="p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-accent uppercase font-mono">Record ITNS 281 Challan Deposit</h3>
          <form onSubmit={handleSubmitChallan} className="space-y-3">
              <div>
                <label className="block text-fg-muted mb-1">Challan / CIN Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 05103212026040100123"
                  value={challanNo}
                  onChange={(e) => setChallanNo(e.target.value)}
                  className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-fg-muted mb-1">BSR Code (7 digits) *</label>
                  <input
                    type="text"
                    required
                    placeholder="0510321"
                    maxLength={7}
                    value={bsrCode}
                    onChange={(e) => setBsrCode(e.target.value)}
                    className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-fg-muted mb-1">Deposit Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-fg-muted mb-1">TDS Section</label>
                  <select value={sectionCode} onChange={(e) => setSectionCode(e.target.value)} className="w-full bg-app border border-line p-2 rounded text-fg font-mono">
                    {['194C', '194J_TECH', '194J_PROF', '194I', '194H', '194Q'].map((s) => (
                      <option key={s} value={s}>{formatDualSection(s, actMode)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-fg-muted mb-1">Amount Deposited (₹) *</label>
                  <NumericTextInput
                    maxDecimals={2}
                    required
                    placeholder="15000.00"
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
                  />
                </div>
              </div>
              {unpaidRecords.length > 0 && (
                <div className="bg-app border border-line rounded p-2 max-h-28 overflow-y-auto space-y-1">
                  <div className="text-[11px] font-mono text-fg-muted uppercase">Link Pending Deductions (Optional):</div>
                  {unpaidRecords.map((u) => (
                    <label key={u.id} className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="flex items-center gap-1.5">
                        <input type="checkbox" checked={selectedIds.includes(u.id)} onChange={() => toggleLinkId(u.id)} />
                        <span>{u.voucherNo || u.date} • {u.partyName}</span>
                      </span>
                      <span className="font-mono text-accent">{formatPaise(u.tdsDeductedPaise)}</span>
                    </label>
                  ))}
                </div>
              )}
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChallanModal(false)}
                  className="px-3 py-1.5 bg-surface hover:bg-app text-fg rounded font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded"
                >
                  {isSubmitting ? 'Saving...' : 'Save Challan'}
                </button>
              </div>
            </form>
          </div>
      </ModalShell>
    </div>
  );
};
