import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Plus, CheckCircle, FileText } from 'lucide-react';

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
  onRecordChallan: (data: { challanNo: string; bsrCode: string; date: string; amountPaise: number }) => Promise<void>;
}

export const TdsRegisterSection: React.FC<TdsRegisterSectionProps> = ({ records, onRecordChallan }) => {
  const [showChallanModal, setShowChallanModal] = useState(false);
  const [challanNo, setChallanNo] = useState('');
  const [bsrCode, setBsrCode] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amountRupees, setAmountRupees] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalDeducted = records.reduce((acc, r) => acc + r.tdsDeductedPaise, 0);
  const totalPaid = records.filter((r) => r.isPaid).reduce((acc, r) => acc + r.tdsDeductedPaise, 0);
  const totalPayable = totalDeducted - totalPaid;

  const handleSubmitChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round(parseFloat(amountRupees || '0') * 100);
    if (!challanNo.trim() || !bsrCode.trim() || paise <= 0) return;

    setIsSubmitting(true);
    try {
      await onRecordChallan({ challanNo, bsrCode, date, amountPaise: paise });
      setShowChallanModal(false);
      setChallanNo('');
      setBsrCode('');
      setAmountRupees('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary Chips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
          <span className="text-slate-400 font-mono">Total TDS Deducted</span>
          <div className="text-base font-bold font-num text-white mt-1">{formatPaise(totalDeducted)}</div>
          <span className="text-[11px] text-slate-400">Current Financial Year</span>
        </div>
        <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
          <span className="text-emerald-400 font-mono">Total Deposited (Challan 281)</span>
          <div className="text-base font-bold font-num text-emerald-400 mt-1">{formatPaise(totalPaid)}</div>
          <span className="text-[11px] text-slate-400">Deposited to Central Govt</span>
        </div>
        <div className="bg-[#143A5E] p-3 rounded border border-amber-500/50">
          <span className="text-amber-300 font-mono font-bold">TDS Payable (Due by 7th)</span>
          <div className="text-base font-bold font-num text-amber-300 mt-1">{formatPaise(totalPayable)}</div>
          <span className="text-[11px] text-slate-300">Pending Challan Payment</span>
        </div>
      </div>

      {/* Action Header */}
      <div className="flex justify-between items-center bg-[#13304F] p-3 rounded border border-[#234E70]">
        <div>
          <h3 className="text-xs font-bold text-amber-300 font-mono uppercase">
            TDS Deductions Register & Form 26Q Report
          </h3>
          <p className="text-xs text-slate-300">Sections 194C (Contractor), 194J (Professional), 194I (Rent), 194H (Commission)</p>
        </div>
        <button
          type="button"
          onClick={() => setShowChallanModal(true)}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition shadow"
        >
          <Plus className="w-4 h-4" />
          <span>Record ITNS 281 Challan</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
            <tr>
              <th className="p-2 border-r border-[#234E70]">Date</th>
              <th className="p-2 border-r border-[#234E70]">Voucher</th>
              <th className="p-2 border-r border-[#234E70]">Deductee Name</th>
              <th className="p-2 border-r border-[#234E70]">PAN</th>
              <th className="p-2 border-r border-[#234E70]">Section</th>
              <th className="p-2 border-r border-[#234E70] text-right">Gross (₹)</th>
              <th className="p-2 border-r border-[#234E70] text-center">Rate</th>
              <th className="p-2 border-r border-[#234E70] text-right">TDS (₹)</th>
              <th className="p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            {records.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-slate-400">
                  No TDS deductions recorded yet.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="hover:bg-[#16385B] transition">
                  <td className="p-2 border-r border-[#1D4064] font-mono">{r.date}</td>
                  <td className="p-2 border-r border-[#1D4064] font-mono text-amber-200">{r.voucherNo}</td>
                  <td className="p-2 border-r border-[#1D4064] font-semibold">{r.partyName}</td>
                  <td className="p-2 border-r border-[#1D4064] font-mono text-slate-300">{r.pan}</td>
                  <td className="p-2 border-r border-[#1D4064] font-mono text-amber-300 font-bold">{r.section}</td>
                  <td className="p-2 border-r border-[#1D4064] text-right font-num">{formatPaise(r.grossAmountPaise)}</td>
                  <td className="p-2 border-r border-[#1D4064] text-center font-mono">{r.ratePercent}%</td>
                  <td className="p-2 border-r border-[#1D4064] text-right font-num font-bold text-amber-300">
                    {formatPaise(r.tdsDeductedPaise)}
                  </td>
                  <td className="p-2 text-center">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      r.isPaid ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' : 'bg-amber-950 text-amber-300 border border-amber-700'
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

      {showChallanModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#102A45] border border-amber-400/50 rounded-lg shadow-2xl max-w-md w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-amber-300 uppercase font-mono">Record ITNS 281 Challan Deposit</h3>
            <form onSubmit={handleSubmitChallan} className="space-y-3">
              <div>
                <label className="block text-slate-300 mb-1">Challan / CIN Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 05103212026040100123"
                  value={challanNo}
                  onChange={(e) => setChallanNo(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-300 mb-1">BSR Code (7 digits) *</label>
                  <input
                    type="text"
                    required
                    placeholder="0510321"
                    maxLength={7}
                    value={bsrCode}
                    onChange={(e) => setBsrCode(e.target.value)}
                    className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Deposit Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Amount Deposited (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="15000.00"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChallanModal(false)}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded"
                >
                  {isSubmitting ? 'Saving...' : 'Save Challan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
