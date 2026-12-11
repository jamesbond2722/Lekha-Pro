import { useMemo } from 'react';
import type { StockSummaryItemRow } from '../../shared/stockSummaryTree';

interface UseStockSummaryActionsOpts {
  hasGroups: boolean;
  viewMode: 'group' | 'item';
  setViewMode: (updater: (m: 'group' | 'item') => 'group' | 'item') => void;
  openMasterModal: (type: 'stockItem') => void;
  metaItemId?: string;
  selectedItem?: StockSummaryItemRow;
  openTab: (view: any, title: string, meta?: any) => void;
  setActiveView: (view: any) => void;
}

export function useStockSummaryActions({
  hasGroups,
  viewMode,
  setViewMode,
  openMasterModal,
  metaItemId,
  selectedItem,
  openTab,
  setActiveView
}: UseStockSummaryActionsOpts) {
  return useMemo(
    () => [
      ...(hasGroups
        ? [
            {
              label: viewMode === 'group' ? 'Item-wise' : 'Group-wise',
              active: viewMode === 'item',
              onClick: () => setViewMode((m) => (m === 'group' ? 'item' : 'group'))
            }
          ]
        : []),
      { label: '+ New Item', onClick: () => openMasterModal('stockItem') },
      ...(!metaItemId && selectedItem
        ? [
            {
              label: 'Compare in Tab',
              onClick: () =>
                openTab('stockSummary', `${selectedItem.name} (Stock)`, {
                  itemId: selectedItem.id,
                  itemName: selectedItem.name
                })
            },
            {
              label: 'Analyse',
              onClick: () =>
                openTab('movementAnalysis', `Analyse: ${selectedItem.name}`, {
                  itemId: selectedItem.id,
                  itemName: selectedItem.name
                })
            }
          ]
        : []),
      {
        label: 'Ageing & Margin',
        onClick: () => openTab('inventoryHub', 'Inventory Management Hub', { initialTab: 'reports' })
      },
      { label: 'Godowns & Stock Audit', onClick: () => setActiveView('inventoryHub') }
    ],
    [hasGroups, viewMode, setViewMode, openMasterModal, metaItemId, selectedItem, openTab, setActiveView]
  );
}
