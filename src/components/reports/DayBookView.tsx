import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Voucher } from '../../types';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { KeyboardList } from '../common/KeyboardList';
import { 
  BookOpen, 
  Download, 
  ArrowLeft, 
  Search, 
  Printer, 
  FileText, 
  Edit3, 
  Trash2, 
  Plus 
} from 'lucide-react';

export const DayBookView: React.FC = () => {
  const { 
    vouchers, 
    activeCompany, 
    setActiveView, 
    openVoucherModal, 
    deleteVoucher, 
    setPrintVoucher, 
    setPrintMode 
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState<string>('2024-04-01');
  const [toDate, setToDate] = useState<string>('2025-03-31');

  const filtered = vouchers.filter((v) => {
    if (selectedType !== 'ALL' && v.voucherType !== selectedType) return false;
    if (v.date < fromDate || v.date > toDate) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchNum = v.voucherNumber.toLowerCase().includes(q);
      const matchParty = v.partyName?.toLowerCase().includes(q) || false;
      const matchNarration = v.narration?.toLowerCase().includes(q) || false;
      const matchLedger = v.entries.some(e => e.ledgerName.toLowerCase().includes(q));
      if (!matchNum && !matchParty && !matchNarration && !matchLedger) return false;
    }
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date));

  const totalFilteredPaise = filtered.reduce((sum, v) => sum + v.totalAmountPaise, 0);

  const handleExportCsv = () => {
    const headers = ['Date', 'Type', 'Voucher Number', 'Particulars / Party', 'Debit Total (Rs)', 'Narration'];
    const rows = filtered.map(v => [
      v.date,
      v.voucherType,
      v.voucherNumber,
      v.partyName || v.entries[0]?.ledgerName || '',
      (v.totalAmountPaise / 100).toFixed(2),
      v.narration || ''
    ]);
    exportToCsv(`DayBook_${activeCompany?.name}.csv`, headers, rows);
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'Sales': return 'bg-emerald-950 text-emerald-300 border border-emerald-800';
      case 'Purchase': return 'bg-orange-950 text-orange-300 border border-orange-800';
      case 'Receipt': return 'bg-teal-950 text-teal-300 border border-teal-800';
      case 'Payment': return 'bg-rose-950 text-rose-300 border border-rose-800';
      case 'Contra': return 'bg-sky-950 text-sky-300 border border-sky-800';
      default: return 'bg-slate-800 text-slate-300';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-[#0A192F] text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#1E3A5F] gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-[#132A44] hover:bg-[#1C3E60] text-slate-300"
            title="Back to Dashboard (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#F7B500]" />
              <span>Day Book Register</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • ↑↓ navigate, Enter to open voucher, Esc to return
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => openVoucherModal('Sales')}
            className="flex items-center space-x-1 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1.5 rounded text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Voucher</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="flex items-center space-x-1.5 bg-[#122A46] hover:bg-[#16385F] text-slate-200 hover:text-white px-3 py-1.5 rounded text-xs font-medium border border-[#2C4F76]"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter strip */}
      <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search voucher, party..."
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded pl-8 pr-3 py-1.5 text-white placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none font-semibold"
          >
            <option value="ALL">All Voucher Types</option>
            <option value="Sales">Sales (F8)</option>
            <option value="Purchase">Purchase (F9)</option>
            <option value="Payment">Payment (F5)</option>
            <option value="Receipt">Receipt (F6)</option>
            <option value="Contra">Contra (F4)</option>
            <option value="Journal">Journal (F7)</option>
          </select>
        </div>

        <div className="flex items-center space-x-1.5 bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 font-mono">
          <span className="text-slate-400 text-[10px]">From:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="bg-transparent text-white focus:outline-none w-full"
          />
        </div>

        <div className="flex items-center space-x-1.5 bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 font-mono">
          <span className="text-slate-400 text-[10px]">To:</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="bg-transparent text-white focus:outline-none w-full"
          />
        </div>
      </div>

      {/* Summary status */}
      <div className="flex justify-between items-center text-xs font-mono text-slate-400 px-1">
        <span>Showing {filtered.length} vouchers</span>
        <span className="text-amber-300 font-bold">
          Total Value: {formatPaise(totalFilteredPaise)}
        </span>
      </div>

      {/* Day Book Table with Keyboard Navigation */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-2">Type</th>
                <th className="py-2.5 px-2">Voucher #</th>
                <th className="py-2.5 px-3">Particulars / Party</th>
                <th className="py-2.5 px-2">Narration</th>
                <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <KeyboardList
              as="tbody"
              className="divide-y divide-[#17304D]"
              items={filtered}
              getKey={(v) => v.id}
              getText={(v) => v.partyName || v.entries[0]?.ledgerName || v.voucherNumber}
              onEnter={(v) => openVoucherModal(v.voucherType, v)}
              onEsc={() => setActiveView('dashboard')}
              emptyMessage="No transactions match the selected filters."
              renderItem={(vch, idx, isSelected) => (
                <tr
                  key={vch.id}
                  className={`cursor-pointer transition ${
                    isSelected
                      ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white'
                      : 'hover:bg-[#142C48]'
                  }`}
                >
                  <td className="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">
                    {isSelected && <span className="text-[#F7B500] font-bold mr-1">▶</span>}
                    {formatDateToDisplay(vch.date)}
                  </td>
                  <td className="py-2 px-2 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono ${getTypeBadge(vch.voucherType)}`}>
                      {vch.voucherType}
                    </span>
                  </td>
                  <td className="py-2 px-2 font-mono text-amber-300 font-bold whitespace-nowrap">
                    {vch.voucherNumber}
                  </td>
                  <td className="py-2 px-3 text-white font-semibold truncate max-w-[220px]">
                    {vch.partyName || vch.entries[0]?.ledgerName}
                  </td>
                  <td className="py-2 px-2 text-slate-400 text-[11px] truncate max-w-[200px]">
                    {vch.narration || '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-white whitespace-nowrap">
                    {formatPaise(vch.totalAmountPaise)}
                  </td>
                  <td className="py-2 px-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center space-x-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setPrintVoucher(vch);
                          setPrintMode('taxInvoice');
                        }}
                        className="p-1 rounded bg-[#132C4A] hover:bg-[#1F4572] text-slate-200"
                        title="Print GST Invoice (A4)"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setPrintVoucher(vch);
                          setPrintMode('thermal');
                        }}
                        className="p-1 rounded bg-[#132C4A] hover:bg-[#1F4572] text-amber-300"
                        title="Print Thermal POS Receipt"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openVoucherModal(vch.voucherType, vch);
                        }}
                        className="p-1 rounded bg-[#132C4A] hover:bg-[#1F4572] text-sky-400"
                        title="Alter Voucher (Enter)"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Are you sure you want to delete ${vch.voucherType} ${vch.voucherNumber}?`)) {
                            deleteVoucher(vch.id);
                          }
                        }}
                        className="p-1 rounded bg-[#132C4A] hover:bg-rose-900 text-rose-400"
                        title="Delete Voucher"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            />
          </table>
        </div>
      </div>
    </div>
  );
};
