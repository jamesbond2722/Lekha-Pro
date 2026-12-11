import React from 'react';
import type { AccountGroup, Godown, Ledger, StockCategory, StockItem, Unit } from '../../types';
import type { MastersTab } from './MastersHeader';
import { MastersLedgersTable, MastersStockTable, MastersGroupsTable } from './MastersTables';
import { MastersUnitsTable, MastersCategoriesTable, MastersGodownsTable } from './MastersInventoryTables';
import { GroupSummaryView, type GroupSummaryNode } from './GroupSummaryView';
import { StockGroupTreeView } from './StockGroupTreeView';
import { CostCentresPanel } from './CostCentresPanel';

interface MastersTabContentProps {
  activeTab: MastersTab;
  search: string;
  groups: AccountGroup[];
  filteredLedgers: Ledger[];
  filteredStock: StockItem[];
  filteredCategories: StockCategory[];
  filteredUnits: Unit[];
  filteredGodowns: Godown[];
  onEscDashboard: () => void;
  onOpenLedgerStatement: (ledger: { id: string; name: string }) => void;
  onOpenMasterModal: (type: 'stockGroup') => void;
  onAddSubGroup: (node: GroupSummaryNode) => void;
  onNewPrimaryGroup: () => void;
  onAlterLedger: (l: Ledger) => void;
  onDeleteLedger: (l: Ledger) => void;
  onAlterGroup: (g: AccountGroup | GroupSummaryNode) => void;
  onDeleteGroup: (g: AccountGroup | GroupSummaryNode) => void;
  onAlterStockGroup: (g: { id: string; name: string; parentGroupId?: string | null }) => void;
  onDeleteStockGroup: (g: { id: string; name: string }) => void;
  onAlterStockItem: (i: { id: string; name: string }) => void;
  onDeleteStockItem: (i: { id: string; name: string }) => void;
  onAlterCategory: (c: StockCategory) => void;
  onDeleteCategory: (c: StockCategory) => void;
  onAlterUnit: (u: Unit) => void;
  onDeleteUnit: (u: Unit) => void;
  onAlterGodown: (g: Godown) => void;
  onDeleteGodown: (g: Godown) => void;
}

export const MastersTabContent: React.FC<MastersTabContentProps> = ({
  activeTab,
  search,
  groups,
  filteredLedgers,
  filteredStock,
  filteredCategories,
  filteredUnits,
  filteredGodowns,
  onEscDashboard,
  onOpenLedgerStatement,
  onOpenMasterModal,
  onAddSubGroup,
  onNewPrimaryGroup,
  onAlterLedger,
  onDeleteLedger,
  onAlterGroup,
  onDeleteGroup,
  onAlterStockGroup,
  onDeleteStockGroup,
  onAlterStockItem,
  onDeleteStockItem,
  onAlterCategory,
  onDeleteCategory,
  onAlterUnit,
  onDeleteUnit,
  onAlterGodown,
  onDeleteGodown
}) => (
  <div className="bg-surface border border-line rounded-lg overflow-hidden shadow-sm flex-1">
    {activeTab === 'stockTree' && (
      <StockGroupTreeView
        onAlterGroup={onAlterStockGroup}
        onAddSubGroup={() => onOpenMasterModal('stockGroup')}
        onDeleteGroup={onDeleteStockGroup}
        onAlterItem={onAlterStockItem}
        onDeleteItem={onDeleteStockItem}
      />
    )}
    {activeTab === 'ledgers' && (
      <MastersLedgersTable
        ledgers={filteredLedgers}
        onEsc={onEscDashboard}
        onViewRegister={onOpenLedgerStatement}
        onAlter={onAlterLedger}
        onDelete={onDeleteLedger}
      />
    )}
    {activeTab === 'groupSummary' && (
      <GroupSummaryView
        onAlterGroup={onAlterGroup}
        onAddSubGroup={onAddSubGroup}
        onNewPrimaryGroup={onNewPrimaryGroup}
        onDeleteGroup={onDeleteGroup}
        onOpenLedger={onOpenLedgerStatement}
      />
    )}
    {activeTab === 'groups' && (
      <MastersGroupsTable groups={groups} onEsc={onEscDashboard} onAlter={onAlterGroup} onDelete={onDeleteGroup} />
    )}
    {activeTab === 'stock' && (
      <MastersStockTable items={filteredStock} onEsc={onEscDashboard} onEnter={onAlterStockItem} />
    )}
    {activeTab === 'categories' && (
      <MastersCategoriesTable
        categories={filteredCategories}
        onEsc={onEscDashboard}
        onAlter={onAlterCategory}
        onDelete={onDeleteCategory}
      />
    )}
    {activeTab === 'units' && (
      <MastersUnitsTable units={filteredUnits} onEsc={onEscDashboard} onAlter={onAlterUnit} onDelete={onDeleteUnit} />
    )}
    {activeTab === 'godowns' && (
      <MastersGodownsTable
        godowns={filteredGodowns}
        onEsc={onEscDashboard}
        onAlter={onAlterGodown}
        onDelete={onDeleteGodown}
      />
    )}
    {activeTab === 'costCentres' && <CostCentresPanel search={search} />}
  </div>
);
