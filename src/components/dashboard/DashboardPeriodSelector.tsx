import React from 'react';
import { Calendar } from 'lucide-react';
import { DashboardPeriod } from './dashboardUtils';

interface DashboardPeriodSelectorProps {
  period: DashboardPeriod;
  setPeriod: (period: DashboardPeriod) => void;
}

export const DashboardPeriodSelector: React.FC<DashboardPeriodSelectorProps> = ({
  period,
  setPeriod
}) => {
  const options: { id: DashboardPeriod; label: string }[] = [
    { id: 'month', label: 'This Month' },
    { id: 'quarter', label: 'This Quarter' },
    { id: 'fy', label: 'This FY' },
    { id: 'all', label: 'All Time' }
  ];

  return (
    <div 
      className="flex items-center space-x-1.5 bg-[#0E2034] p-1 rounded-xl border border-[#203F64] shrink-0 text-xs font-mono shadow-inner"
      role="region"
      aria-label="Dashboard Period Filter"
    >
      <div className="flex items-center space-x-1 pl-2 pr-1 text-slate-400">
        <Calendar className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-[11px] uppercase tracking-wider font-semibold">Period:</span>
      </div>
      <div className="flex space-x-1">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setPeriod(opt.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setPeriod(opt.id);
              }
            }}
            tabIndex={0}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-amber-400 ${
              period === opt.id
                ? 'bg-[#F7B500] text-slate-950 font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-[#183556]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};
