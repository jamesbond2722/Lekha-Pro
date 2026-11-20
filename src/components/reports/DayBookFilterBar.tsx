import React from 'react';
import { Search } from 'lucide-react';

interface DayBookFilterBarProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedType: string;
  setSelectedType: (type: string) => void;
  fromDate: string;
  setFromDate: (date: string) => void;
  toDate: string;
  setToDate: (date: string) => void;
  auditPill: 'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED';
  setAuditPill: (pill: 'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED') => void;
}

export const DayBookFilterBar: React.FC<DayBookFilterBarProps> = ({
  searchTerm,
  setSearchTerm,
  selectedType,
  setSelectedType,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  auditPill,
  setAuditPill
}) => {
  return (
    <div className="space-y-2">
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

      {/* Audit Status Filter Pills */}
      <div className="flex items-center space-x-2 text-xs font-mono px-1">
        <span className="text-slate-400 text-[11px]">Audit Filter:</span>
        {(['ALL', 'CREATED', 'ALTERED', 'CANCELLED'] as const).map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => setAuditPill(pill)}
            className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase transition ${
              auditPill === pill
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'bg-[#142C48] text-slate-300 hover:text-white border border-[#23456C]'
            }`}
          >
            {pill}
          </button>
        ))}
      </div>
    </div>
  );
};
