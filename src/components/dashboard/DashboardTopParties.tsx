import React, { useState } from 'react';
import { PartyOutstanding } from './dashboardUtils';
import { formatPaise } from '../../utils/formatters';
import { Users, ArrowUpRight } from 'lucide-react';
import { AppView } from '../../context/AppContext';
import { openLedger } from '../../utils/openLedger';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardTopPartiesProps {
  topDebtors: PartyOutstanding[];
  topCreditors: PartyOutstanding[];
  openTab: (view: AppView, customTitle?: string, metadata?: any) => void;
}

export const DashboardTopParties: React.FC<DashboardTopPartiesProps> = ({
  topDebtors,
  topCreditors,
  openTab
}) => {
  const { tr, tm } = useTranslation();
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
      data-focus-item="true"
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          handleClick();
        }
      }}
      className="bg-surface border border-line hover:border-accent shadow-sm hover:shadow-md focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent rounded-xl p-5 transition flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <Users className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-fg">
              {tr('Largest pending balances')}
            </span>
          </div>

          <div className="flex bg-app p-0.5 rounded-lg border border-line text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('debtors')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                activeTab === 'debtors'
                  ? 'bg-accent text-accent-fg'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              {tr('Customers')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('creditors')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                activeTab === 'creditors'
                  ? 'bg-accent text-accent-fg'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              {tr('Suppliers')}
            </button>
          </div>
        </div>

        <div className="mt-3 divide-y divide-line">
          {currentList.length === 0 ? (
            <div className="py-6 text-center text-xs text-fg-muted">
              {tr('No pending party balances yet.')}
            </div>
          ) : (
            currentList.map((party, index) => (
              <div
                key={party.ledgerId}
                onClick={() => openLedger(party.ledgerId, { openTab, ledgerName: party.name, trail: ['Home'] })}
                className="py-2 flex items-center justify-between text-xs cursor-pointer hover:bg-app px-1.5 rounded transition"
              >
                <div className="flex items-center space-x-2 min-w-0 pr-2">
                  <span className="w-5 text-xs text-fg-muted font-medium">
                    #{index + 1}
                  </span>
                  <div className="truncate">
                    <div className="text-fg font-medium truncate max-w-[170px]">
                      {tm(party.name)}
                    </div>
                    {party.cityOrState && (
                      <div className="text-xs text-fg-muted truncate">
                        {party.cityOrState}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className={`font-semibold ${activeTab === 'debtors' ? 'text-success' : 'text-danger'}`}>
                    {formatPaise(party.balancePaise)}
                  </div>
                  <div className="text-xs text-fg-muted">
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
        className="mt-4 pt-2.5 border-t border-line text-xs text-accent flex items-center justify-between cursor-pointer hover:underline"
      >
        <span>{tr(activeTab === 'debtors' ? 'View Customer balances' : 'View Supplier balances')}</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </div>
    </div>
  );
};
