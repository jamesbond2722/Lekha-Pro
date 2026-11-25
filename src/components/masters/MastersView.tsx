import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, AccountGroup, StockGroup, StockItem, StockCategory, Unit, Godown } from '../../types';
import { AlertCircle } from 'lucide-react';
import { 
  MastersLedgersTable, 
  MastersStockTable, 
  MastersGroupsTable 
} from './MastersTables';
import {
  MastersUnitsTable,
  MastersCategoriesTable,
  MastersGodownsTable
} from './MastersInventoryTables';
import { GroupSummaryView, GroupSummaryNode } from './GroupSummaryView';
import { StockGroupTreeView } from './StockGroupTreeView';
import { AlterMasterModal } from './AlterMasterModal';
import { MastersHeader, MastersTab } from './MastersHeader';
import { LedgerCleanupPanel } from './LedgerCleanupPanel';

export const MastersView: React.FC = () => {
  const { 
    ledgers, 
    groups, 
    stockItems, 
    units, 
    categories,
    godowns,
    activeCompany, 
    setActiveView, 
    openMasterModal,
    deleteLedger,
    deleteGroup,
    deleteStockGroup,
    deleteStockItem,
    deleteCategory,
    deleteUnit,
    deleteGodown,
    refreshData
  } = useApp();

  const [activeTab, setActiveTab] = useState<MastersTab>('stockTree');
  const [search, setSearch] = useState('');
  const [selectedLedger, setSelectedLedger] = useState<Ledger | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<AccountGroup | null>(null);
  const [selectedStockGroup, setSelectedStockGroup] = useState<StockGroup | null>(null);
  const [selectedStockItem, setSelectedStockItem] = useState<StockItem | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<StockCategory | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [selectedGodown, setSelectedGodown] = useState<Godown | null>(null);
  const [isAlterModalOpen, setIsAlterModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearSelection = () => {
    setSelectedLedger(null);
    setSelectedGroup(null);
    setSelectedStockGroup(null);
    setSelectedStockItem(null);
    setSelectedCategory(null);
    setSelectedUnit(null);
    setSelectedGodown(null);
  };

  const filteredLedgers = ledgers.filter(l => 
    l.name.toLowerCase().includes(search.toLowerCase()) ||
    (l.groupName && l.groupName.toLowerCase().includes(search.toLowerCase())) ||
    (l.gstin && l.gstin.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredStock = stockItems.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.hsnCode.includes(search)
  );

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredGodowns = godowns.filter(g =>
    g.name.toLowerCase().includes(search.toLowerCase()) ||
    (g.location && g.location.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredUnits = units.filter(u =>
    u.symbol.toLowerCase().includes(search.toLowerCase()) ||
    (u.formalName && u.formalName.toLowerCase().includes(search.toLowerCase()))
  );

  const handleAlterLedger = (ledger: Ledger) => {
    clearSelection();
    setSelectedLedger(ledger);
    setIsAlterModalOpen(true);
  };

  const handleDeleteLedger = async (ledger: Ledger) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete ledger "${ledger.name}"?`)) return;
    try { await deleteLedger(ledger.id); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete ledger.'); }
  };

  const handleAlterGroup = (group: AccountGroup | GroupSummaryNode) => {
    clearSelection();
    setSelectedGroup(groups.find(g => g.id === group.id) || group as any);
    setIsAlterModalOpen(true);
  };

  const handleDeleteGroup = async (group: AccountGroup | GroupSummaryNode) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete group "${group.name}"?`)) return;
    try { await deleteGroup(group.id); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete group.'); }
  };

  const handleAlterStockGroup = (group: { id: string; name: string; parentGroupId?: string | null }) => {
    clearSelection();
    setSelectedStockGroup(group as StockGroup);
    setIsAlterModalOpen(true);
  };

  const handleDeleteStockGroup = async (group: { id: string; name: string }) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete stock group "${group.name}"?`)) return;
    try { await deleteStockGroup(group.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete stock group.'); }
  };

  const handleAlterStockItem = (item: { id: string; name: string }) => {
    clearSelection();
    setSelectedStockItem(stockItems.find(s => s.id === item.id) || null);
    setIsAlterModalOpen(true);
  };

  const handleDeleteStockItem = async (item: { id: string; name: string }) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete stock item "${item.name}"?`)) return;
    try { await deleteStockItem(item.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete stock item.'); }
  };

  const handleAlterCategory = (cat: StockCategory) => {
    clearSelection();
    setSelectedCategory(cat);
    setIsAlterModalOpen(true);
  };

  const handleDeleteCategory = async (cat: StockCategory) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete category "${cat.name}"?`)) return;
    try { await deleteCategory(cat.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete category.'); }
  };

  const handleAlterUnit = (unit: Unit) => {
    clearSelection();
    setSelectedUnit(unit);
    setIsAlterModalOpen(true);
  };

  const handleDeleteUnit = async (u: Unit) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete unit "${u.symbol}"?`)) return;
    try { await deleteUnit(u.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete unit.'); }
  };

  const handleAlterGodown = (g: Godown) => {
    clearSelection();
    setSelectedGodown(g);
    setIsAlterModalOpen(true);
  };

  const handleDeleteGodown = async (g: Godown) => {
    setErrorMessage(null);
    if (!window.confirm(`Are you sure you want to delete godown "${g.name}"?`)) return;
    try { await deleteGodown(g.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete godown.'); }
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
        categoriesCount={categories.length}
        godownsCount={godowns.length}
        onBack={() => setActiveView('dashboard')}
        onNewLedger={() => openMasterModal('ledger')}
        onNewStockGroup={() => openMasterModal('stockGroup')}
        onNewStockItem={() => openMasterModal('stockItem')}
        onNewCategory={() => openMasterModal('category')}
        onNewUnit={() => openMasterModal('unit')}
        onNewGodown={() => openMasterModal('godown')}
      />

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

      {activeTab === 'ledgers' && <LedgerCleanupPanel />}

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
        {activeTab === 'categories' && (
          <MastersCategoriesTable
            categories={filteredCategories}
            onEsc={() => setActiveView('dashboard')}
            onAlter={handleAlterCategory}
            onDelete={handleDeleteCategory}
          />
        )}
        {activeTab === 'units' && (
          <MastersUnitsTable
            units={filteredUnits}
            onEsc={() => setActiveView('dashboard')}
            onAlter={handleAlterUnit}
            onDelete={handleDeleteUnit}
          />
        )}
        {activeTab === 'godowns' && (
          <MastersGodownsTable
            godowns={filteredGodowns}
            onEsc={() => setActiveView('dashboard')}
            onAlter={handleAlterGodown}
            onDelete={handleDeleteGodown}
          />
        )}
      </div>

      <AlterMasterModal
        isOpen={isAlterModalOpen}
        ledgerToEdit={selectedLedger}
        groupToEdit={selectedGroup}
        stockGroupToEdit={selectedStockGroup}
        stockItemToEdit={selectedStockItem}
        categoryToEdit={selectedCategory}
        unitToEdit={selectedUnit}
        godownToEdit={selectedGodown}
        onClose={() => {
          setIsAlterModalOpen(false);
          clearSelection();
        }}
        onSaved={refreshData}
      />
    </div>
  );
};
