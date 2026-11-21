import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Plus, CheckCircle, AlertTriangle, XCircle, Printer } from 'lucide-react';

export interface ChequeItem {
  id: string;
  chequeNo: string;
  bankName: string;
  payee: string;
  date: string;
  amountPaise: number;
  status: 'ISSUED' | 'CLEARED' | 'BOUNCED' | 'CANCELLED';
  clearingDate?: string;
  bounceReason?: string;
}

interface ChequeRegisterSectionProps {
  cheques: ChequeItem[];
  onIssueCheque: (data: { chequeNo: string; payee: string; date: string; amountPaise: number }) => Promise<void>;
  onUpdateStatus: (id: string, status: 'CLEARED' | 'BOUNCED' | 'CANCELLED', reason?: string) => Promise<void>;
}

export const ChequeRegisterSection: React.FC<ChequeRegisterSectionProps> = ({
  cheques,
  onIssueCheque,
  onUpdateStatus
}) => {
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [chequeNo, setChequeNo] = useState('');
  const [payee, setPayee] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amountRupees, setAmountRupees] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round(parseFloat(amountRupees || '0') * 100);
    if (!chequeNo.trim() || !payee.trim() || paise <= 0) return;

    setIsSubmitting(true);
    try {
      await onIssueCheque({ chequeNo, payee, date, amountPaise: paise });
      setShowIssueModal(false);
      setChequeNo('');
      setPayee('');
      setAmountRupees('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-[#13304F] p-3 rounded border border-[#234E70]">
        <div>
          <h3 className="text-sm font-bold text-amber-300 font-mono uppercase">Cheque Book & Register</h3>
          <p className="text-xs text-slate-300">Track issued cheques, clearing dates, and bounces</p>
        </div>
        <button
          type="button"
          onClick={() => setShowIssueModal(true)}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition shadow"
        >
          <Plus className="w-4 h-4" />
          <span>Record Issued Cheque</span>
        </button>
      </div>

      <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
            <tr>
              <th className="p-2.5 border-r border-[#234E70] w-28">Cheque No</th>
              <th className="p-2.5 border-r border-[#234E70] w-24">Date</th>
              <th className="p-2.5 border-r border-[#234E70]">Payee / Beneficiary</th>
              <th className="p-2.5 border-r border-[#234E70] text-right w-32">Amount</th>
              <th className="p-2.5 border-r border-[#234E70] w-28 text-center">Status</th>
              <th className="p-2.5 text-center w-40">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            {cheques.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  No cheques recorded yet. Click "Record Issued Cheque" to add one.
                </td>
              </tr>
            ) : (
              cheques.map((c) => (
                <tr key={c.id} className="hover:bg-[#16385B] transition">
                  <td className="p-2.5 border-r border-[#1D4064] font-mono font-bold text-amber-300">{c.chequeNo}</td>
                  <td className="p-2.5 border-r border-[#1D4064] font-mono">{c.date}</td>
                  <td className="p-2.5 border-r border-[#1D4064] font-semibold">{c.payee}</td>
                  <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-slate-100">
                    {formatPaise(c.amountPaise)}
                  </td>
                  <td className="p-2.5 border-r border-[#1D4064] text-center">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                      c.status === 'CLEARED' ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' :
                      c.status === 'BOUNCED' ? 'bg-rose-950 text-rose-400 border border-rose-700' :
                      c.status === 'CANCELLED' ? 'bg-slate-800 text-slate-400 border border-slate-600' :
                      'bg-amber-950 text-amber-300 border border-amber-700'
                    }`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="p-2.5 text-center space-x-1.5">
                    {c.status === 'ISSUED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(c.id, 'CLEARED')}
                          title="Mark Cleared"
                          className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(c.id, 'BOUNCED', 'Insufficient Funds')}
                          title="Mark Bounced"
                          className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-semibold"
                        >
                          Bounce
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showIssueModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#102A45] border border-amber-400/50 rounded-lg shadow-2xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-sm font-bold text-amber-300 uppercase font-mono">Record Issued Cheque</h3>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1">Cheque Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 000125"
                  value={chequeNo}
                  onChange={(e) => setChequeNo(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Payee / Beneficiary Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Reliance Petrochemicals Ltd"
                  value={payee}
                  onChange={(e) => setPayee(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-300 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="25000.00"
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIssueModal(false)}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded"
                >
                  {isSubmitting ? 'Saving...' : 'Save Cheque'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
