import React, { useState } from 'react';
import { Calendar, CheckCircle2, Clock, AlertTriangle, ShieldCheck, Filter } from 'lucide-react';

export interface DueDateItem {
  id: string;
  category: 'GST' | 'TDS' | 'INCOME_TAX' | 'TRUST' | 'ROC';
  title: string;
  period: string;
  dueDate: string;
  description: string;
  status: 'PENDING' | 'FILED' | 'OVERDUE';
  filedOn?: string;
  ackNumber?: string;
}

const INITIAL_DUE_DATES: DueDateItem[] = [
  { id: 'c1', category: 'TDS', title: 'TDS Deposit (Challan 281)', period: 'April 2026', dueDate: '2026-05-07', description: 'Monthly deposit of tax deducted at source for April', status: 'FILED', filedOn: '2026-05-06', ackNumber: 'CIN05103212026' },
  { id: 'c2', category: 'GST', title: 'GSTR-1 (Outward Supplies)', period: 'April 2026', dueDate: '2026-05-11', description: 'Monthly statement of outward supplies for April', status: 'FILED', filedOn: '2026-05-10', ackNumber: 'ARN27052600123' },
  { id: 'c3', category: 'GST', title: 'GSTR-3B (Monthly Summary)', period: 'April 2026', dueDate: '2026-05-20', description: 'Monthly return and tax payment for April', status: 'FILED', filedOn: '2026-05-19', ackNumber: 'ARN27052600456' },
  { id: 'c4', category: 'TDS', title: 'TDS Deposit (Challan 281)', period: 'May 2026', dueDate: '2026-06-07', description: 'Monthly deposit of tax deducted at source for May', status: 'PENDING' },
  { id: 'c5', category: 'GST', title: 'GSTR-1 (Outward Supplies)', period: 'May 2026', dueDate: '2026-06-11', description: 'Monthly statement of outward supplies for May', status: 'PENDING' },
  { id: 'c6', category: 'INCOME_TAX', title: 'Advance Tax (1st Instalment)', period: 'Q1 FY 2026-27', dueDate: '2026-06-15', description: '15% of estimated income tax liability', status: 'PENDING' },
  { id: 'c7', category: 'GST', title: 'GSTR-3B (Monthly Summary)', period: 'May 2026', dueDate: '2026-06-20', description: 'Monthly return and tax payment for May', status: 'PENDING' },
  { id: 'c8', category: 'TDS', title: 'TDS Deposit (Challan 281)', period: 'June 2026', dueDate: '2026-07-07', description: 'Monthly deposit of tax deducted at source for June', status: 'PENDING' },
  { id: 'c9', category: 'TDS', title: 'Form 26Q (Q1 TDS Return)', period: 'Q1 FY 2026-27', dueDate: '2026-07-31', description: 'Quarterly statement of tax deducted (non-salary)', status: 'PENDING' },
  { id: 'c10', category: 'INCOME_TAX', title: 'Income Tax Return (ITR)', period: 'AY 2026-27', dueDate: '2026-07-31', description: 'Non-audit business & personal tax return filing', status: 'PENDING' },
  { id: 'c11', category: 'INCOME_TAX', title: 'Advance Tax (2nd Instalment)', period: 'Q2 FY 2026-27', dueDate: '2026-09-15', description: '45% cumulative estimated tax payment', status: 'PENDING' },
  { id: 'c12', category: 'TRUST', title: 'Form 10B / 10BB Audit Report', period: 'AY 2026-27', dueDate: '2026-09-30', description: 'Statutory audit report for charitable trusts & institutions', status: 'PENDING' }
];

export const ComplianceCalendarView: React.FC = () => {
  const [items, setItems] = useState<DueDateItem[]>(INITIAL_DUE_DATES);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [selectedItem, setSelectedItem] = useState<DueDateItem | null>(null);
  const [ackNo, setAckNo] = useState('');
  const [filingDate, setFilingDate] = useState(new Date().toISOString().slice(0, 10));

  const filtered = items.filter((item) => {
    if (filterCategory !== 'ALL' && item.category !== filterCategory) return false;
    if (filterStatus === 'PENDING' && item.status !== 'PENDING') return false;
    if (filterStatus === 'FILED' && item.status !== 'FILED') return false;
    return true;
  });

  const handleMarkFiled = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setItems((prev) =>
      prev.map((i) =>
        i.id === selectedItem.id
          ? { ...i, status: 'FILED', filedOn: filingDate, ackNumber: ackNo || 'FILED_OFFLINE' }
          : i
      )
    );
    setSelectedItem(null);
    setAckNo('');
  };

  const totalFiled = items.filter((i) => i.status === 'FILED').length;
  const totalPending = items.filter((i) => i.status === 'PENDING').length;

  return (
    <div className="h-full flex flex-col bg-[#0A192F] text-slate-100 overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102A45] p-3.5 rounded border border-[#234E70]">
        <div className="flex items-center space-x-3">
          <Calendar className="w-6 h-6 text-amber-400" />
          <div>
            <h1 className="text-base font-bold text-white font-mono uppercase tracking-wider">
              Statutory Compliance & Due Date Calendar (FY 2026-27)
            </h1>
            <p className="text-xs text-slate-400">
              Track GSTR-1, GSTR-3B, TDS Challans, Form 26Q, Advance Tax and ITR Filings
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="bg-emerald-950/80 border border-emerald-700 px-3 py-1.5 rounded text-emerald-300 font-mono font-bold">
            {totalFiled} Filed
          </div>
          <div className="bg-amber-950/80 border border-amber-700 px-3 py-1.5 rounded text-amber-300 font-mono font-bold">
            {totalPending} Upcoming
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-[#0D2136] p-2.5 rounded border border-[#1D4064] text-xs">
        <div className="flex items-center space-x-1.5 text-slate-400">
          <Filter className="w-3.5 h-3.5" />
          <span>Category:</span>
        </div>
        {['ALL', 'GST', 'TDS', 'INCOME_TAX', 'TRUST'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCategory(cat)}
            className={`px-2.5 py-1 rounded font-mono transition ${
              filterCategory === cat ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-[#16385B]'
            }`}
          >
            {cat}
          </button>
        ))}

        <div className="ml-auto flex items-center space-x-1.5">
          <span className="text-slate-400">Status:</span>
          {['ALL', 'PENDING', 'FILED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-2.5 py-1 rounded font-mono transition ${
                filterStatus === st ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-[#16385B]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar List */}
      <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
            <tr>
              <th className="p-2.5 border-r border-[#234E70] w-32">Statutory Due Date</th>
              <th className="p-2.5 border-r border-[#234E70] w-24 text-center">Category</th>
              <th className="p-2.5 border-r border-[#234E70]">Compliance Task & Return</th>
              <th className="p-2.5 border-r border-[#234E70] w-32">Period</th>
              <th className="p-2.5 border-r border-[#234E70] w-28 text-center">Status</th>
              <th className="p-2.5 text-center w-36">Action / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-[#16385B] transition">
                <td className="p-2.5 border-r border-[#1D4064] font-mono font-bold text-amber-300">{item.dueDate}</td>
                <td className="p-2.5 border-r border-[#1D4064] text-center font-mono">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#1C3E60] text-slate-200">
                    {item.category}
                  </span>
                </td>
                <td className="p-2.5 border-r border-[#1D4064]">
                  <div className="font-semibold text-slate-100">{item.title}</div>
                  <div className="text-[11px] text-slate-400">{item.description}</div>
                </td>
                <td className="p-2.5 border-r border-[#1D4064] font-mono text-slate-300">{item.period}</td>
                <td className="p-2.5 border-r border-[#1D4064] text-center">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                    item.status === 'FILED' ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' : 'bg-amber-950 text-amber-300 border border-amber-700'
                  }`}>
                    {item.status}
                  </span>
                </td>
                <td className="p-2.5 text-center">
                  {item.status === 'FILED' ? (
                    <div className="text-[11px] font-mono text-emerald-400">
                      Filed: {item.filedOn} <br />
                      <span className="text-slate-400">{item.ackNumber}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setSelectedItem(item); setAckNo(''); }}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition"
                    >
                      Mark as Filed
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal to Mark as Filed */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#102A45] border border-amber-400/50 rounded-lg shadow-2xl max-w-md w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-amber-300 uppercase font-mono">
              Record Filing: {selectedItem.title}
            </h3>
            <form onSubmit={handleMarkFiled} className="space-y-3">
              <div>
                <label className="block text-slate-300 mb-1">Filing Date *</label>
                <input
                  type="date"
                  required
                  value={filingDate}
                  onChange={(e) => setFilingDate(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">ARN / Challan CIN / Ack Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ARN270626001234"
                  value={ackNo}
                  onChange={(e) => setAckNo(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded"
                >
                  Save Filing Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
