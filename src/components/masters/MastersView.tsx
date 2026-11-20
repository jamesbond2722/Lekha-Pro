import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, AccountGroup, StockGroup, StockItem } from '../../types';
import { AlertCircle } from 'lucide-react';
import { 
  MastersLedgersTable, 
  MastersStockTable, 
  MastersGroupsTable, 
  MastersUnitsTable 
} from './MastersTables';
import { GroupSummaryView, GroupSummaryNode } from './GroupSummaryView';
import { StockGroupTreeView } from './StockGroupTreeView';
import { AlterMasterModal } from './AlterMasterModal';
import { MastersHeader, MastersTab } from './MastersHeader';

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
    deleteStockGroup,
    deleteStockItem,
    refreshData
  } = useApp();

  const [activeTab, setActiveTab] = useState<MastersTab>('stockTree');
  const [search, setSearch] = useState('');
  const [selectedLedger, setSelectedLedger] = useState<Ledger | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<AccountGroup | null>(null);
  const [selectedStockGroup, setSelectedStockGroup] = useState<StockGroup | null>(null);
  const [selectedStockItem, setSelectedStockItem] = useState<StockItem | null>(null);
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
    setSelectedStockGroup(null);
    setSelectedStockItem(null);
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
    setSelectedStockGroup(null);
    setSelectedStockItem(null);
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

  const handleAlterStockGroup = (group: { id: string; name: string; parentGroupId?: string | null }) => {
    setSelectedStockGroup(group as StockGroup);
    setSelectedLedger(null);
    setSelectedGroup(null);
    setSelectedStockItem(null);
    setIsAlterModalOpen(true);
  };

  const handleDeleteStockGroup = async (group: { id: string; name: string }) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete stock group "${group.name}"?`)) return;
    try {
      await deleteStockGroup(group.id);
      await refreshData();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete stock group.');
    }
  };

  const handleAlterStockItem = (item: { id: string; name: string }) => {
    const fullItem = stockItems.find(s => s.id === item.id) || null;
    setSelectedStockItem(fullItem);
    setSelectedLedger(null);
    setSelectedGroup(null);
    setSelectedStockGroup(null);
    setIsAlterModalOpen(true);
  };

  const handleDeleteStockItem = async (item: { id: string; name: string }) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete stock item "${item.name}"?`)) return;
    try {
      await deleteStockItem(item.id);
      await refreshData();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete stock item.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-[#0A192F] text-slate-100">
      <MastersHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        search={search}
        setSearch={setSearch}
        companyName={activeCompany?.name}
        ledgersCount={ledgers.length}
        groupsCount={groups.length}
        stockItemsCount={stockItems.length}
        unitsCount={units.length}
        onBack={() => setActiveView('dashboard')}
        onNewLedger={() => openMasterModal('ledger')}
        onNewStockGroup={() => openMasterModal('stockGroup')}
        onNewStockItem={() => openMasterModal('stockItem')}
      />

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

      {/* Main Content Table based on Tab */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm flex-1">
        {activeTab === 'stockTree' && (
          <StockGroupTreeView
            onAlterGroup={handleAlterStockGroup}
            onAddSubGroup={() => openMasterModal('stockGroup')}
            onDeleteGroup={handleDeleteStockGroup}
            onAlterItem={handleAlterStockItem}
            onDeleteItem={handleDeleteStockItem}
          />
        )}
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
            onAddSubGroup={() => openMasterModal('group')}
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
            onEnter={(item) => handleAlterStockItem(item)}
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
        stockGroupToEdit={selectedStockGroup}
        stockItemToEdit={selectedStockItem}
        onClose={() => {
          setIsAlterModalOpen(false);
          setSelectedLedger(null);
          setSelectedGroup(null);
          setSelectedStockGroup(null);
          setSelectedStockItem(null);
        }}
        onSaved={refreshData}
      />
    </div>
  );
};
