import React, { useState } from 'react';
import { PartyOutstanding } from './dashboardUtils';
import { formatPaise } from '../../utils/formatters';
import { Users, ArrowUpRight, UserCheck, Truck } from 'lucide-react';
import { AppView } from '../../context/AppContext';

interface DashboardTopPartiesProps {
  topDebtors: PartyOutstanding[];
  topCreditors: PartyOutstanding[];
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardTopParties: React.FC<DashboardTopPartiesProps> = ({
  topDebtors,
  topCreditors,
  openTab
}) => {
  const [activeTab, setActiveTab] = useState<'debtors' | 'creditors'>('debtors');

  const handleClick = () => {
    openTab(
      'trialBalance',
      activeTab === 'debtors' ? 'Sundry Debtors' : 'Sundry Creditors'
    );
  };

  const currentList = activeTab === 'debtors' ? topDebtors : topCreditors;

  return (
    <div
      role="region"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          handleClick();
        }
      }}
      className="bg-[#0D2137] border border-[#1F4166] hover:border-indigo-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-indigo-950 text-indigo-400 border border-indigo-800">
              <Users className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              Top Parties Outstanding
            </span>
          </div>

          {/* Toggle Tab */}
          <div className="flex bg-[#081726] p-0.5 rounded-lg border border-[#1B385C] text-xs font-mono">
            <button
              type="button"
              onClick={() => setActiveTab('debtors')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                activeTab === 'debtors'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Debtors (5)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('creditors')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                activeTab === 'creditors'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Creditors (5)
            </button>
          </div>
        </div>

        {/* List of Parties */}
        <div className="mt-3 divide-y divide-[#152E4A]">
          {currentList.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 font-mono">
              No outstanding balances found.
            </div>
          ) : (
            currentList.map((party, index) => (
              <div
                key={party.ledgerId}
                onClick={handleClick}
                className="py-2 flex items-center justify-between text-xs font-mono cursor-pointer hover:bg-[#122A46] px-1 rounded transition"
              >
                <div className="flex items-center space-x-2 min-w-0 pr-2">
                  <span className="w-4 text-[10px] text-slate-500 font-bold">
                    #{index + 1}
                  </span>
                  <div className="truncate">
                    <div className="text-white font-medium truncate max-w-[170px]">
                      {party.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {party.cityOrState}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-bold ${activeTab === 'debtors' ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {formatPaise(party.balancePaise)}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono uppercase">
                    {activeTab === 'debtors' ? 'Dr' : 'Cr'}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div
        onClick={handleClick}
        className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] text-indigo-400 font-mono flex items-center justify-between cursor-pointer hover:underline"
      >
        <span>View all {activeTab === 'debtors' ? 'Debtors' : 'Creditors'}</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </div>
    </div>
  );
};
