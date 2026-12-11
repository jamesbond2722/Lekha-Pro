import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, AccountGroup, StockGroup, StockItem, StockCategory, Unit, Godown } from '../../types';
import { AlertCircle } from 'lucide-react';
import type { GroupSummaryNode } from './GroupSummaryView';
import { AlterMasterModal } from './AlterMasterModal';
import { MastersHeader, MastersTab } from './MastersHeader';
import { MastersTabContent } from './MastersTabContent';
import { LedgerCleanupPanel } from './LedgerCleanupPanel';
import { OpeningBalanceBanner } from './OpeningBalanceBanner';
import { useFilteredMasters } from './useFilteredMasters';
import { useFeature } from '../../hooks/useFeature';
import { appConfirm } from '../../utils/appDialog';
import { openLedger } from '../../utils/openLedger';

export const MastersView: React.FC = () => {
  const { 
    ledgers, 
    groups, 
    stockItems, 
    units, 
    categories,
    godowns,
    activeCompany,
    activeTab: workspaceTab,
    setActiveView,
    openTab,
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

  const initialTabMeta = workspaceTab?.metadata?.mastersTab as MastersTab | undefined;
  const [activeTab, setActiveTab] = useState<MastersTab>(initialTabMeta || 'ledgers');
  useEffect(() => {
    if (initialTabMeta) setActiveTab(initialTabMeta);
  }, [initialTabMeta]);
  const [search, setSearch] = useState('');
  const [selectedLedger, setSelectedLedger] = useState<Ledger | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<AccountGroup | null>(null);
  const [selectedStockGroup, setSelectedStockGroup] = useState<StockGroup | null>(null);
  const [selectedStockItem, setSelectedStockItem] = useState<StockItem | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<StockCategory | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [selectedGodown, setSelectedGodown] = useState<Godown | null>(null);
  const [newGroupParentId, setNewGroupParentId] = useState<string | null | undefined>(undefined);
  const [isAlterModalOpen, setIsAlterModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const showGodowns = useFeature('multi_godown');
  const showCostCentres = useFeature('cost_centres');

  const clearSelection = () => {
    setSelectedLedger(null);
    setSelectedGroup(null);
    setSelectedStockGroup(null);
    setSelectedStockItem(null);
    setSelectedCategory(null);
    setSelectedUnit(null);
    setSelectedGodown(null);
    setNewGroupParentId(undefined);
  };

  const {
    filteredLedgers,
    filteredStock,
    filteredCategories,
    filteredGodowns,
    filteredUnits
  } = useFilteredMasters({ search, ledgers, stockItems, categories, godowns, units });

  const handleAlterLedger = (ledger: Ledger) => {
    clearSelection();
    setSelectedLedger(ledger);
    setIsAlterModalOpen(true);
  };

  const handleDeleteLedger = async (ledger: Ledger) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete ledger "${ledger.name}"?`, 'Delete Ledger'))) return;
    try { await deleteLedger(ledger.id); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete ledger.'); }
  };

  const handleAlterGroup = (group: AccountGroup | GroupSummaryNode) => {
    clearSelection();
    setSelectedGroup(groups.find(g => g.id === group.id) || group as any);
    setIsAlterModalOpen(true);
  };

  const handleDeleteGroup = async (group: AccountGroup | GroupSummaryNode) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete group "${group.name}"?`, 'Delete Group'))) return;
    try { await deleteGroup(group.id); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete group.'); }
  };

  const handleAlterStockGroup = (group: { id: string; name: string; parentGroupId?: string | null }) => {
    clearSelection();
    setSelectedStockGroup(group as StockGroup);
    setIsAlterModalOpen(true);
  };

  const handleDeleteStockGroup = async (group: { id: string; name: string }) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete stock group "${group.name}"?`, 'Delete Stock Group'))) return;
    try { await deleteStockGroup(group.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete stock group.'); }
  };

  const handleAlterStockItem = (item: { id: string; name: string }) => {
    clearSelection();
    setSelectedStockItem(stockItems.find(s => s.id === item.id) || null);
    setIsAlterModalOpen(true);
  };

  const handleDeleteStockItem = async (item: { id: string; name: string }) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete stock item "${item.name}"?`, 'Delete Stock Item'))) return;
    try { await deleteStockItem(item.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete stock item.'); }
  };

  const handleAlterCategory = (cat: StockCategory) => {
    clearSelection();
    setSelectedCategory(cat);
    setIsAlterModalOpen(true);
  };

  const handleDeleteCategory = async (cat: StockCategory) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete category "${cat.name}"?`, 'Delete Category'))) return;
    try { await deleteCategory(cat.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete category.'); }
  };

  const handleAlterUnit = (unit: Unit) => {
    clearSelection();
    setSelectedUnit(unit);
    setIsAlterModalOpen(true);
  };

  const handleDeleteUnit = async (u: Unit) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete unit "${u.symbol}"?`, 'Delete Unit'))) return;
    try { await deleteUnit(u.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete unit.'); }
  };

  const handleAlterGodown = (g: Godown) => {
    clearSelection();
    setSelectedGodown(g);
    setIsAlterModalOpen(true);
  };

  const handleDeleteGodown = async (g: Godown) => {
    setErrorMessage(null);
    if (!(await appConfirm(`Are you sure you want to delete godown "${g.name}"?`, 'Delete Godown'))) return;
    try { await deleteGodown(g.id); await refreshData(); } catch (err: any) { setErrorMessage(err?.message || 'Failed to delete godown.'); }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-app text-fg">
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
        showGodowns={showGodowns}
        showCostCentres={showCostCentres}
        onBack={() => setActiveView('dashboard')}
        onNewGroup={() => openMasterModal('group')}
        onNewLedger={() => openMasterModal('ledger')}
        onNewStockGroup={() => openMasterModal('stockGroup')}
        onNewStockItem={() => openMasterModal('stockItem')}
        onNewCategory={() => openMasterModal('category')}
        onNewUnit={() => openMasterModal('unit')}
        onNewGodown={() => openMasterModal('godown')}
      />

      {errorMessage && (
        <div className="p-3 bg-app border border-danger text-danger rounded flex items-center justify-between text-xs font-semibold">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-danger shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" tabIndex={-1} onClick={() => setErrorMessage(null)} className="text-fg-muted hover:text-fg font-mono">
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'ledgers' && <OpeningBalanceBanner ledgers={ledgers} stockItems={stockItems} />}
      {activeTab === 'ledgers' && <LedgerCleanupPanel />}

      <MastersTabContent
        activeTab={activeTab}
        search={search}
        groups={groups}
        filteredLedgers={filteredLedgers}
        filteredStock={filteredStock}
        filteredCategories={filteredCategories}
        filteredUnits={filteredUnits}
        filteredGodowns={filteredGodowns}
        onEscDashboard={() => setActiveView('dashboard')}
        onOpenLedgerStatement={(l) => openLedger(l.id, { openTab, ledgerName: l.name, trail: ['Masters'] })}
        onOpenMasterModal={(t) => openMasterModal(t)}
        onAddSubGroup={(node) => {
          clearSelection();
          setNewGroupParentId(node.id);
          setIsAlterModalOpen(true);
        }}
        onNewPrimaryGroup={() => {
          clearSelection();
          setNewGroupParentId(null);
          setIsAlterModalOpen(true);
        }}
        onAlterLedger={handleAlterLedger}
        onDeleteLedger={handleDeleteLedger}
        onAlterGroup={handleAlterGroup}
        onDeleteGroup={handleDeleteGroup}
        onAlterStockGroup={handleAlterStockGroup}
        onDeleteStockGroup={handleDeleteStockGroup}
        onAlterStockItem={handleAlterStockItem}
        onDeleteStockItem={handleDeleteStockItem}
        onAlterCategory={handleAlterCategory}
        onDeleteCategory={handleDeleteCategory}
        onAlterUnit={handleAlterUnit}
        onDeleteUnit={handleDeleteUnit}
        onAlterGodown={handleAlterGodown}
        onDeleteGodown={handleDeleteGodown}
      />

      <AlterMasterModal
        isOpen={isAlterModalOpen}
        ledgerToEdit={selectedLedger}
        groupToEdit={selectedGroup}
        stockGroupToEdit={selectedStockGroup}
        stockItemToEdit={selectedStockItem}
        categoryToEdit={selectedCategory}
        unitToEdit={selectedUnit}
        godownToEdit={selectedGodown}
        newGroupParentId={newGroupParentId}
        onClose={() => {
          setIsAlterModalOpen(false);
          clearSelection();
        }}
        onSaved={refreshData}
      />
    </div>
  );
};
