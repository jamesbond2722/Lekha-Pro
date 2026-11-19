import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { 
  Plus, 
  ArrowLeft, 
  Book, 
  Box, 
  Layers, 
  Ruler, 
  Search, 
  Edit3 
} from 'lucide-react';

export const MastersView: React.FC = () => {
  const { 
    ledgers, 
    groups, 
    stockItems, 
    units, 
    activeCompany, 
    setActiveView, 
    openMasterModal 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'ledgers' | 'stock' | 'groups' | 'units'>('ledgers');
  const [search, setSearch] = useState('');

  const filteredLedgers = ledgers.filter(l => 
    l.name.toLowerCase().includes(search.toLowerCase()) ||
    (l.groupName && l.groupName.toLowerCase().includes(search.toLowerCase())) ||
    (l.gstin && l.gstin.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredStock = stockItems.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.hsnCode.includes(search)
  );

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 bg-[#0A192F] text-slate-100">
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
              <Layers className="w-5 h-5 text-[#F7B500]" />
              <span>Masters Management & Chart of Accounts</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • Configure accounts, groups, products, and units
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => openMasterModal('ledger')}
            className="flex items-center space-x-1 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1.5 rounded text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Alt+C New Ledger</span>
          </button>
          <button
            onClick={() => openMasterModal('stockItem')}
            className="flex items-center space-x-1 bg-[#1B3A5B] hover:bg-[#254F7C] text-amber-300 px-3 py-1.5 rounded text-xs font-bold transition border border-[#2C4F76]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Stock Item</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-[#10243C] p-1 rounded-lg border border-[#23456C]">
          <button
            onClick={() => setActiveTab('ledgers')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'ledgers' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Book className="w-3.5 h-3.5" />
            <span>Ledgers ({ledgers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('stock')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'stock' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Stock Items ({stockItems.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('groups')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'groups' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Account Groups ({groups.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('units')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'units' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Units ({units.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search masters..."
            className="w-full bg-[#10243C] border border-[#23456C] rounded pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none"
          />
        </div>
      </div>

      {/* Main Content Table based on Tab */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        {activeTab === 'ledgers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                  <th className="py-2.5 px-3">Ledger Name</th>
                  <th className="py-2.5 px-3">Parent Group</th>
                  <th className="py-2.5 px-2">GSTIN</th>
                  <th className="py-2.5 px-2">State</th>
                  <th className="py-2.5 px-3 text-right">Opening Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#17304D]">
                {filteredLedgers.map((l) => (
                  <tr key={l.id} className="hover:bg-[#142C48] transition">
                    <td className="py-2 px-3 font-semibold text-white">
                      {l.name}
                    </td>
                    <td className="py-2 px-3 text-amber-300 font-mono text-[11px]">
                      {l.groupName || l.groupId}
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-300 text-[11px]">
                      {l.gstin || '-'}
                    </td>
                    <td className="py-2 px-2 text-slate-300 text-[11px]">
                      {l.state ? `${l.state} (${l.stateCode})` : '-'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-white">
                      {l.openingBalancePaise > 0 ? `${formatPaise(l.openingBalancePaise)} ${l.openingBalanceType}` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'stock' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                  <th className="py-2.5 px-3">Item Name</th>
                  <th className="py-2.5 px-2">Alias / SKU</th>
                  <th className="py-2.5 px-2">HSN Code</th>
                  <th className="py-2.5 px-2 text-center">Unit</th>
                  <th className="py-2.5 px-2 text-center">GST %</th>
                  <th className="py-2.5 px-3 text-right">Standard Pur. Rate</th>
                  <th className="py-2.5 px-3 text-right">Standard Sell Rate</th>
                  <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Current Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#17304D]">
                {filteredStock.map((item) => (
                  <tr key={item.id} className="hover:bg-[#142C48] transition">
                    <td className="py-2 px-3 font-semibold text-white">
                      {item.name}
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-400">
                      {item.alias || '-'}
                    </td>
                    <td className="py-2 px-2 font-mono text-amber-300">
                      {item.hsnCode}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-300">
                      {item.unitSymbol}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-emerald-400 font-bold">
                      {item.gstRatePercent}%
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      {formatPaise(item.standardPurchasePricePaise)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-white">
                      {formatPaise(item.standardSellingPricePaise)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-sky-300 bg-[#0F2236]">
                      {item.currentQty} {item.unitSymbol}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'groups' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                  <th className="py-2.5 px-3">Group Name</th>
                  <th className="py-2.5 px-3">Accounting Nature</th>
                  <th className="py-2.5 px-3">Affects Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#17304D]">
                {groups.map((g) => (
                  <tr key={g.id} className="hover:bg-[#142C48] transition">
                    <td className="py-2 px-3 font-semibold text-white">
                      {g.name}
                    </td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                        g.nature === 'Asset' ? 'bg-sky-950 text-sky-300' :
                        g.nature === 'Liability' ? 'bg-amber-950 text-amber-300' :
                        g.nature === 'Income' ? 'bg-emerald-950 text-emerald-300' :
                        'bg-rose-950 text-rose-300'
                      }`}>
                        {g.nature}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300 font-mono">
                      {g.affectsGrossProfit ? 'Yes (Trading Account)' : 'No (Balance Sheet / Net Profit)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'units' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                  <th className="py-2.5 px-3">Symbol</th>
                  <th className="py-2.5 px-3">Formal Name</th>
                  <th className="py-2.5 px-3">Decimal Places</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#17304D]">
                {units.map((u) => (
                  <tr key={u.id} className="hover:bg-[#142C48] transition">
                    <td className="py-2 px-3 font-bold font-mono text-amber-300">
                      {u.symbol}
                    </td>
                    <td className="py-2 px-3 font-semibold text-white">
                      {u.formalName} ({u.name})
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-300">
                      {u.decimalPlaces}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
