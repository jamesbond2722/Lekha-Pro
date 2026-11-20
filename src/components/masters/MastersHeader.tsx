import React from 'react';
import { 
  Plus, 
  ArrowLeft, 
  Book, 
  Box, 
  Layers, 
  Ruler, 
  Search, 
  FolderTree 
} from 'lucide-react';

export type MastersTab = 'ledgers' | 'groupSummary' | 'stockTree' | 'stock' | 'groups' | 'units';

interface MastersHeaderProps {
  activeTab: MastersTab;
  setActiveTab: (tab: MastersTab) => void;
  search: string;
  setSearch: (search: string) => void;
  companyName?: string;
  ledgersCount: number;
  groupsCount: number;
  stockItemsCount: number;
  unitsCount: number;
  onBack: () => void;
  onNewLedger: () => void;
  onNewStockGroup: () => void;
  onNewStockItem: () => void;
}

export const MastersHeader: React.FC<MastersHeaderProps> = ({
  activeTab,
  setActiveTab,
  search,
  setSearch,
  companyName,
  ledgersCount,
  groupsCount,
  stockItemsCount,
  unitsCount,
  onBack,
  onNewLedger,
  onNewStockGroup,
  onNewStockItem
}) => {
  return (
    <div className="space-y-3">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#1E3A5F] gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack}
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
              {companyName} • Unlimited group nesting, ledger altering & deletion guards
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onNewLedger}
            className="flex items-center space-x-1 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1.5 rounded text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Ledger [Alt+C]</span>
          </button>
          <button
            onClick={onNewStockGroup}
            className="flex items-center space-x-1 bg-[#1A3F68] hover:bg-[#235388] text-amber-300 px-3 py-1.5 rounded text-xs font-bold transition border border-[#2C4F76]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Stock Group</span>
          </button>
          <button
            onClick={onNewStockItem}
            className="flex items-center space-x-1 bg-[#1B3A5B] hover:bg-[#254F7C] text-sky-300 px-3 py-1.5 rounded text-xs font-bold transition border border-[#2C4F76]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Stock Item</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-[#10243C] p-1 rounded-lg border border-[#23456C] overflow-x-auto">
          <button
            onClick={() => setActiveTab('stockTree')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'stockTree' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Stock Groups Tree</span>
          </button>

          <button
            onClick={() => setActiveTab('stock')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'stock' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Stock Items List ({stockItemsCount})</span>
          </button>

          <button
            onClick={() => setActiveTab('ledgers')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'ledgers' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Book className="w-3.5 h-3.5" />
            <span>Ledgers ({ledgersCount})</span>
          </button>

          <button
            onClick={() => setActiveTab('groupSummary')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'groupSummary' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Account Groups Tree</span>
          </button>

          <button
            onClick={() => setActiveTab('groups')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'groups' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Account Groups List ({groupsCount})</span>
          </button>

          <button
            onClick={() => setActiveTab('units')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'units' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Units ({unitsCount})</span>
          </button>
        </div>

        {activeTab !== 'stockTree' && activeTab !== 'groupSummary' && (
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
        )}
      </div>
    </div>
  );
};
