import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import { parseQty } from '../../utils/formatters';
import { buildShortagePoEntries } from './inventoryShortageHelper';
import { ArrowLeft, Layers } from 'lucide-react';
import type { BatchStock, GodownTransferRecord, ReorderAlert } from '../../../electron/engine/inventory/types';
import { WarehouseTabsSection } from './WarehouseTabsSection';
import { PendingOrdersSection } from './PendingOrdersSection';
import { PriceLevelsSection } from './PriceLevelsSection';
import { ManufacturingBomSection } from './ManufacturingBomSection';
import { PhysicalStockSection } from './PhysicalStockSection';
import { StockValuationSection } from './StockValuationSection';
import { StockAnalyticsReportsSection } from './StockAnalyticsReportsSection';
import { RegisterBatchModal } from './BatchExpiryAndSerialModal';
import { handleHorizontalTabKeyDown } from '../../utils/tabKeyboardNav';

type InventoryTab =
  | 'batches'
  | 'transfers'
  | 'physical'
  | 'valuation'
  | 'reports'
  | 'reorder'
  | 'orders'
  | 'priceLevels'
  | 'manufacturing';

interface AdvancedInventoryViewProps {
  /** Show this tab and nothing else (used inside a hub). */
  forcedTab?: InventoryTab;
  /** Hide the screen's own title bar and tab strip because a hub already provides them. */
  embedded?: boolean;
}

export const AdvancedInventoryView: React.FC<AdvancedInventoryViewProps> = ({ forcedTab, embedded = false }) => {
  const {
    stockItems = [],
    godowns = [],
    currentDate,
    periodFrom,
    activeTab: workspaceTab,
    refreshData,
    openVoucherModal,
    setActiveView
  } = useApp();
  const initialTab = forcedTab || (workspaceTab?.metadata?.initialTab as InventoryTab | undefined) || 'batches';
  const [activeTab, setActiveTab] = useState<InventoryTab>(initialTab);
  useEffect(() => {
    const requested = forcedTab || (workspaceTab?.metadata?.initialTab as InventoryTab | undefined);
    if (requested) setActiveTab(requested);
  }, [forcedTab, workspaceTab?.metadata?.initialTab]);
  const [batches, setBatches] = useState<BatchStock[]>([]);
  const [transfers, setTransfers] = useState<GodownTransferRecord[]>([]);
  const [engineAlerts, setEngineAlerts] = useState<ReorderAlert[]>([]);
  const [showNewBatch, setShowNewBatch] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fromGodownId, setFromGodownId] = useState(godowns[0]?.id || 'godown_main');
  const [toGodownId, setToGodownId] = useState(godowns[1]?.id || godowns[0]?.id || 'godown_main');
  const [transferItemId, setTransferItemId] = useState(stockItems[0]?.id || '');
  const [transferQty, setTransferQty] = useState('1');

  const loadInventoryData = async () => {
    setErrorMsg(null);
    try {
      const [bRows, tRows, rRows] = await Promise.all([
        inventoryAdvancedService.getBatchStockReport({ asOfDate: currentDate }).catch(() => []),
        inventoryAdvancedService.getTransfers().catch(() => []),
        inventoryAdvancedService.getReorderAlerts().catch(() => [])
      ]);
      setBatches(bRows || []);
      setTransfers(tRows || []);
      setEngineAlerts(rRows || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load warehouse data.');
    }
  };

  useEffect(() => {
    void loadInventoryData();
  }, [currentDate]);

  useEffect(() => {
    if (!transferItemId && stockItems.length > 0) setTransferItemId(stockItems[0].id);
    if (godowns.length > 0 && !godowns.some((g) => g.id === fromGodownId)) setFromGodownId(godowns[0].id);
    if (godowns.length > 1 && toGodownId === fromGodownId) setToGodownId(godowns[1].id);
  }, [stockItems, godowns]);

  const reorderAlerts = stockItems.filter((i) => {
    const current = i.currentQtyMilli || i.currentQty * 1000;
    const min = i.minStockLevelMilli || (i.minStockLevel || 0) * 1000;
    return min > 0 && current <= min;
  });

  const handleDispatchTransfer = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const qtyMilli = parseQty(transferQty || '0');
      if (!transferItemId || qtyMilli <= 0) throw new Error('Select a valid stock item and positive quantity.');
      const item = stockItems.find((s) => s.id === transferItemId);
      await inventoryAdvancedService.dispatchTransfer({
        fromGodownId,
        toGodownId,
        dispatchDate: currentDate,
        items: [{
          itemId: transferItemId,
          dispatchedQtyMilli: qtyMilli,
          ratePaise: item?.standardPurchasePricePaise || item?.openingRatePaise || 0
        }]
      });
      setStatusMsg('Inter-godown transfer dispatched.');
      await Promise.all([loadInventoryData(), refreshData()]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to dispatch godown transfer.');
    }
  };

  const handleReceiveTransfer = async (transferId: string) => {
    setErrorMsg(null);
    try {
      await inventoryAdvancedService.receiveTransfer({ transferId, receiveDate: currentDate });
      setStatusMsg('Transfer received at destination godown.');
      await Promise.all([loadInventoryData(), refreshData()]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to mark transfer received.');
    }
  };

  const handleGenerateShortagesPo = async () => {
    setErrorMsg(null);
    try {
      const payload = (await inventoryAdvancedService.generateShortagesPo()) as Array<{
        itemId: string;
        itemName: string;
        qtyMilli: number;
        ratePaise: number;
      }> | null;
      if (!payload || payload.length === 0) {
        setStatusMsg('No shortage items below reorder level to generate PO.');
        return;
      }
      const draftedLines = buildShortagePoEntries(payload, stockItems, godowns);
      setStatusMsg(`Prepared Purchase Order draft for ${payload.length} shortage item(s).`);
      openVoucherModal('Purchase Order', undefined, { stockEntries: draftedLines });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate shortage PO.');
    }
  };

  const totalAlerts = Math.max(reorderAlerts.length, engineAlerts.length);
  const tabs: Array<{ id: InventoryTab; label: string }> = [
    { id: 'batches', label: `Batch & Expiry (${batches.length})` },
    { id: 'transfers', label: `Inter-Godown Transfers (${transfers.length})` },
    { id: 'physical', label: 'Physical Stock' },
    { id: 'valuation', label: 'Valuation & Analytics' },
    { id: 'reports', label: 'Ageing, Margin & Godowns' },
    { id: 'reorder', label: `Reorder Alerts (${totalAlerts})` },
    { id: 'orders', label: 'Orders & Quotes' },
    { id: 'priceLevels', label: 'Price Levels' },
    { id: 'manufacturing', label: 'Manufacturing BOM' }
  ];

  return (
    <div className="h-full min-h-0 bg-app text-fg overflow-y-auto p-4 space-y-4">
      {!embedded && (
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3.5 rounded border border-line">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-app hover:border-accent border border-line text-fg-muted hover:text-fg"
            title="Back to Home (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Layers className="w-6 h-6 text-accent" />
          <div>
            <h1 className="text-base font-bold text-fg font-mono uppercase tracking-wider">
              Warehouse, Valuation, Physical Stock &amp; Batches
            </h1>
            <p className="text-xs text-fg-muted">
              Batches &amp; expiry, godown transfers, physical verification, FIFO/Avg valuation, reorder &amp; BOM
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-3 text-xs font-mono">
          <div className="bg-app px-3 py-1.5 rounded border border-line text-fg-muted">
            Active Batches: <span className="text-accent font-bold">{batches.length}</span>
          </div>
          <div className="bg-app px-3 py-1.5 rounded border border-line text-fg-muted">
            Transfers: <span className="text-accent font-bold">{transfers.length}</span>
          </div>
          <div className="bg-app px-3 py-1.5 rounded border border-line text-fg-muted">
            Reorder Alerts: <span className="text-danger font-bold">{totalAlerts}</span>
          </div>
        </div>
      </div>
      )}

      {statusMsg && <div className="p-2.5 rounded bg-surface border border-success text-success text-xs font-mono">{statusMsg}</div>}
      {errorMsg && <div className="p-2.5 rounded bg-surface border border-danger text-danger text-xs font-mono">{errorMsg}</div>}

      {!embedded && (
      <div
        onKeyDown={(e) => handleHorizontalTabKeyDown(e, tabs.map((x) => x.id), activeTab, setActiveTab)}
        className="flex flex-wrap gap-2 border-b border-line pb-1 text-xs"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            data-hub-tab="true"
            aria-pressed={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 rounded font-bold font-mono ${
              activeTab === t.id ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:bg-surface'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      )}

      {(activeTab === 'batches' || activeTab === 'transfers' || activeTab === 'reorder') && (
        <WarehouseTabsSection
          activeTab={activeTab}
          batches={batches}
          transfers={transfers}
          reorderAlerts={reorderAlerts}
          engineReorderAlerts={engineAlerts}
          godowns={godowns}
          stockItems={stockItems}
          currentDate={currentDate}
          fromGodownId={fromGodownId}
          toGodownId={toGodownId}
          transferItemId={transferItemId}
          transferQty={transferQty}
          setFromGodownId={setFromGodownId}
          setToGodownId={setToGodownId}
          setTransferItemId={setTransferItemId}
          setTransferQty={setTransferQty}
          onDispatchTransfer={() => void handleDispatchTransfer()}
          onReceiveTransfer={(id) => void handleReceiveTransfer(id)}
          onOpenVoucher={openVoucherModal}
          onOpenNewBatch={() => setShowNewBatch(true)}
          onGenerateShortagesPo={() => void handleGenerateShortagesPo()}
        />
      )}

      {activeTab === 'physical' && (
        <PhysicalStockSection
          godowns={godowns}
          stockItems={stockItems}
          currentDate={currentDate}
          onStatus={setStatusMsg}
          onError={(m) => setErrorMsg(m || null)}
          onChanged={async () => { await Promise.all([loadInventoryData(), refreshData()]); }}
        />
      )}

      {activeTab === 'valuation' && (
        <StockValuationSection
          stockItems={stockItems}
          currentDate={currentDate}
          onStatus={setStatusMsg}
          onError={(m) => setErrorMsg(m || null)}
          onChanged={async () => { await Promise.all([loadInventoryData(), refreshData()]); }}
        />
      )}

      {activeTab === 'reports' && <StockAnalyticsReportsSection stockItems={stockItems} currentDate={currentDate} fromDate={periodFrom || undefined} />}
      {activeTab === 'orders' && <PendingOrdersSection onOpenVoucher={openVoucherModal} onStatus={setStatusMsg} />}
      {activeTab === 'priceLevels' && <PriceLevelsSection onStatus={setStatusMsg} />}
      {activeTab === 'manufacturing' && <ManufacturingBomSection onStatus={setStatusMsg} onError={setErrorMsg} />}

      {showNewBatch && (
        <RegisterBatchModal
          stockItems={stockItems}
          onClose={() => setShowNewBatch(false)}
          onError={setErrorMsg}
          onSaved={async (msg) => {
            setStatusMsg(msg);
            await loadInventoryData();
          }}
        />
      )}
    </div>
  );
};
