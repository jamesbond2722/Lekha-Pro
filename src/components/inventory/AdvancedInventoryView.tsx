import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { Package, ArrowRightLeft, AlertTriangle, Layers, ShieldCheck, Plus } from 'lucide-react';

interface BatchItem {
  id: string;
  itemName: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  qtyMilli: number;
  unitSymbol: string;
  godown: string;
}

const SAMPLE_BATCHES: BatchItem[] = [
  { id: 'b1', itemName: 'Industrial Adhesive Grade-A', batchNo: 'BATCH-2026-04A', mfgDate: '2026-04-01', expiryDate: '2027-03-31', qtyMilli: 500000, unitSymbol: 'Kg', godown: 'Main Warehouse' },
  { id: 'b2', itemName: 'Chemical Solvent C-9', batchNo: 'BATCH-2026-04B', mfgDate: '2026-04-15', expiryDate: '2026-08-31', qtyMilli: 250000, unitSymbol: 'Ltr', godown: 'Chemical Shed' },
  { id: 'b3', itemName: 'Printed Corrugated Boxes', batchNo: 'LOT-9921', mfgDate: '2026-03-10', expiryDate: '2028-12-31', qtyMilli: 1200000, unitSymbol: 'Nos', godown: 'Packing Store' }
];

export const AdvancedInventoryView: React.FC = () => {
  const { stockItems } = useApp();
  const [activeTab, setActiveTab] = useState<'batches' | 'transfers' | 'reorder'>('batches');
  const [batches] = useState<BatchItem[]>(SAMPLE_BATCHES);

  // Compute reorder items
  const reorderAlerts = stockItems.filter((i) => {
    const current = i.currentQtyMilli || (i.currentQty * 1000);
    const min = i.minStockLevelMilli || ((i.minStockLevel || 0) * 1000);
    return min > 0 && current <= min;
  });

  return (
    <div className="h-full flex flex-col bg-[#0A192F] text-slate-100 overflow-y-auto p-4 space-y-4">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102A45] p-3.5 rounded border border-[#234E70]">
        <div className="flex items-center space-x-3">
          <Layers className="w-6 h-6 text-amber-400" />
          <div>
            <h1 className="text-base font-bold text-white font-mono uppercase tracking-wider">
              Advanced Inventory & Warehouse Center
            </h1>
            <p className="text-xs text-slate-400">
              Batch Tracking, Expiry Management, Godown Transfers and Reorder Level Alerts
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="bg-[#0B1E32] px-3 py-1.5 rounded border border-[#2A5580] text-slate-300 font-mono">
            Total Batches: <span className="text-amber-300 font-bold">{batches.length}</span>
          </div>
          <div className="bg-[#0B1E32] px-3 py-1.5 rounded border border-[#2A5580] text-slate-300 font-mono">
            Low Stock Alerts: <span className="text-rose-400 font-bold">{reorderAlerts.length}</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex space-x-2 border-b border-[#234E70] pb-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('batches')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition ${
            activeTab === 'batches' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          Batch & Expiry Tracker ({batches.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('transfers')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition ${
            activeTab === 'transfers' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          Inter-Godown Transfers
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reorder')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition ${
            activeTab === 'reorder' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          Reorder Level Alerts ({reorderAlerts.length})
        </button>
      </div>

      {/* Batches Table */}
      {activeTab === 'batches' && (
        <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
              <tr>
                <th className="p-2.5 border-r border-[#234E70]">Item Name</th>
                <th className="p-2.5 border-r border-[#234E70] w-36">Batch Number</th>
                <th className="p-2.5 border-r border-[#234E70] w-28">Mfg Date</th>
                <th className="p-2.5 border-r border-[#234E70] w-28">Expiry Date</th>
                <th className="p-2.5 border-r border-[#234E70] w-36">Godown Location</th>
                <th className="p-2.5 border-r border-[#234E70] text-right w-28">Available Qty</th>
                <th className="p-2.5 text-center w-28">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D4064] text-slate-200">
              {batches.map((b) => (
                <tr key={b.id} className="hover:bg-[#16385B] transition">
                  <td className="p-2.5 border-r border-[#1D4064] font-semibold text-slate-100">{b.itemName}</td>
                  <td className="p-2.5 border-r border-[#1D4064] font-mono text-amber-300 font-bold">{b.batchNo}</td>
                  <td className="p-2.5 border-r border-[#1D4064] font-mono text-slate-300">{b.mfgDate}</td>
                  <td className="p-2.5 border-r border-[#1D4064] font-mono text-amber-200">{b.expiryDate}</td>
                  <td className="p-2.5 border-r border-[#1D4064]">{b.godown}</td>
                  <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold">
                    {(b.qtyMilli / 1000).toFixed(2)} {b.unitSymbol}
                  </td>
                  <td className="p-2.5 text-center">
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-700">
                      ACTIVE
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Godown Transfers Panel */}
      {activeTab === 'transfers' && (
        <div className="bg-[#102A45] border border-[#234E70] rounded p-4 space-y-3">
          <div className="flex justify-between items-center border-b border-[#234E70] pb-2">
            <h3 className="text-xs font-bold text-amber-300 font-mono uppercase">
              Record Stock Transfer Between Godowns
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-300 mb-1">Source Godown</label>
              <select className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono">
                <option>Main Warehouse</option>
                <option>Production Godown</option>
                <option>Packing Store</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Destination Godown</label>
              <select className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono">
                <option>Shop Floor Store</option>
                <option>Distribution Hub</option>
                <option>Chemical Shed</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Stock Item</label>
              <select className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono">
                {stockItems.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Transfer Qty</label>
              <input
                type="number"
                placeholder="100.00"
                className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition"
            >
              Post Stock Transfer Journal (Alt+F7)
            </button>
          </div>
        </div>
      )}

      {/* Reorder Alerts */}
      {activeTab === 'reorder' && (
        <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
              <tr>
                <th className="p-2.5 border-r border-[#234E70]">Item Name</th>
                <th className="p-2.5 border-r border-[#234E70] text-right">Current Stock</th>
                <th className="p-2.5 border-r border-[#234E70] text-right">Reorder Level</th>
                <th className="p-2.5 border-r border-[#234E70] text-right">Shortfall</th>
                <th className="p-2.5 text-center">Urgency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D4064] text-slate-200">
              {reorderAlerts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    All stock levels are healthy. No items below reorder threshold.
                  </td>
                </tr>
              ) : (
                reorderAlerts.map((item) => (
                  <tr key={item.id} className="hover:bg-[#16385B] transition">
                    <td className="p-2.5 border-r border-[#1D4064] font-semibold text-slate-100">{item.name}</td>
                    <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-rose-400">
                      {(item.currentQty || 0).toFixed(2)} {item.unitSymbol}
                    </td>
                    <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-amber-300">
                      {(item.minStockLevel || 0).toFixed(2)} {item.unitSymbol}
                    </td>
                    <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-rose-300">
                      {Math.max(0, (item.minStockLevel || 0) - (item.currentQty || 0)).toFixed(2)} {item.unitSymbol}
                    </td>
                    <td className="p-2.5 text-center">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-950 text-rose-400 border border-rose-700">
                        REORDER NOW
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
