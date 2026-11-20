import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, AccountGroup } from '../../types';
import { 
  Plus, 
  ArrowLeft, 
  Book, 
  Box, 
  Layers, 
  Ruler, 
  Search,
  FolderTree,
  AlertCircle
} from 'lucide-react';
import { 
  MastersLedgersTable, 
  MastersStockTable, 
  MastersGroupsTable, 
  MastersUnitsTable 
} from './MastersTables';
import { GroupSummaryView, GroupSummaryNode } from './GroupSummaryView';
import { AlterMasterModal } from './AlterMasterModal';

export const MastersView: React.FC = () => {
  const { 
    ledgers, 
    groups, 
    stockItems, 
    units, 
    activeCompany, 
    setActiveView, 
    openMasterModal,
    deleteLedger,
    deleteGroup,
    refreshData
  } = useApp();

  const [activeTab, setActiveTab] = useState<'ledgers' | 'stock' | 'groups' | 'groupSummary' | 'units'>('ledgers');
  const [search, setSearch] = useState('');
  const [selectedLedger, setSelectedLedger] = useState<Ledger | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<AccountGroup | null>(null);
  const [isAlterModalOpen, setIsAlterModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filteredLedgers = ledgers.filter(l => 
    l.name.toLowerCase().includes(search.toLowerCase()) ||
    (l.groupName && l.groupName.toLowerCase().includes(search.toLowerCase())) ||
    (l.gstin && l.gstin.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredStock = stockItems.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.hsnCode.includes(search)
  );

  const handleAlterLedger = (ledger: Ledger) => {
    setSelectedLedger(ledger);
    setSelectedGroup(null);
    setIsAlterModalOpen(true);
  };

  const handleDeleteLedger = async (ledger: Ledger) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete ledger "${ledger.name}"?`)) return;
    try {
      await deleteLedger(ledger.id);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete ledger.');
    }
  };

  const handleAlterGroup = (group: AccountGroup | GroupSummaryNode) => {
    const grp = groups.find(g => g.id === group.id) || group as any;
    setSelectedGroup(grp);
    setSelectedLedger(null);
    setIsAlterModalOpen(true);
  };

  const handleDeleteGroup = async (group: AccountGroup | GroupSummaryNode) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete group "${group.name}"?`)) return;
    try {
      await deleteGroup(group.id);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete group.');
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
              <Layers className="w-5 h-5 text-[#F7B500]" />
              <span>Masters Management & Chart of Accounts</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • Unlimited group nesting, ledger altering & deletion guards
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => openMasterModal('ledger')}
            className="flex items-center space-x-1 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1.5 rounded text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Ledger [Alt+C]</span>
          </button>
          <button
            onClick={() => openMasterModal('group' as any)}
            className="flex items-center space-x-1 bg-[#153B60] hover:bg-[#1C4E7F] text-slate-200 px-3 py-1.5 rounded text-xs font-bold transition border border-[#2C4F76]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Group</span>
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

      {/* Error alert */}
      {errorMessage && (
        <div className="p-3 bg-red-950/80 border border-red-500 text-red-200 rounded flex items-center justify-between text-xs font-semibold">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-slate-400 hover:text-white font-mono">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-[#10243C] p-1 rounded-lg border border-[#23456C] overflow-x-auto">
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
            onClick={() => setActiveTab('groupSummary')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'groupSummary' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Group Summary Tree</span>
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
            onClick={() => setActiveTab('stock')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'stock' ? 'bg-[#F7B500] text-slate-950 font-bold shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Stock Items ({stockItems.length})</span>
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

        {activeTab !== 'groupSummary' && (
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

      {/* Main Content Table based on Tab */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm flex-1">
        {activeTab === 'ledgers' && (
          <MastersLedgersTable
            ledgers={filteredLedgers}
            onEsc={() => setActiveView('dashboard')}
            onAlter={handleAlterLedger}
            onDelete={handleDeleteLedger}
          />
        )}
        {activeTab === 'groupSummary' && (
          <GroupSummaryView
            onAlterGroup={handleAlterGroup}
            onAddSubGroup={() => openMasterModal('group' as any)}
            onDeleteGroup={handleDeleteGroup}
          />
        )}
        {activeTab === 'groups' && (
          <MastersGroupsTable
            groups={groups}
            onEsc={() => setActiveView('dashboard')}
            onAlter={handleAlterGroup}
            onDelete={handleDeleteGroup}
          />
        )}
        {activeTab === 'stock' && (
          <MastersStockTable
            items={filteredStock}
            onEsc={() => setActiveView('dashboard')}
          />
        )}
        {activeTab === 'units' && (
          <MastersUnitsTable
            units={units}
            onEsc={() => setActiveView('dashboard')}
          />
        )}
      </div>

      {/* Alter Master Modal */}
      <AlterMasterModal
        isOpen={isAlterModalOpen}
        ledgerToEdit={selectedLedger}
        groupToEdit={selectedGroup}
        onClose={() => setIsAlterModalOpen(false)}
        onSaved={refreshData}
      />
    </div>
  );
};
