import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import { formatPaise, parseQty, rupeesToPaise } from '../../utils/formatters';
import { Factory, Plus, Trash2 } from 'lucide-react';
import type { BomRecord } from '../../../electron/engine/inventory/types';
import { NumericTextInput } from '../common/inputs';

export const ManufacturingBomSection: React.FC<{ onStatus: (msg: string) => void; onError: (msg: string) => void }> = ({
  onStatus,
  onError
}) => {
  const { stockItems = [], godowns = [], currentDate, refreshData } = useApp();
  const [boms, setBoms] = useState<Array<BomRecord & { itemName: string }>>([]);
  const [fgItemId, setFgItemId] = useState(stockItems[0]?.id || '');
  const [bomName, setBomName] = useState('');
  const [outputQty, setOutputQty] = useState('1');
  const [compItemId, setCompItemId] = useState(stockItems[1]?.id || stockItems[0]?.id || '');
  const [compQty, setCompQty] = useState('1');
  const [lines, setLines] = useState<Array<{ componentItemId: string; componentItemName: string; qtyMilli: number; scrapBp: number }>>([]);

  const [selectedBomId, setSelectedBomId] = useState('');
  const [produceQty, setProduceQty] = useState('1');
  const [sourceGodownId, setSourceGodownId] = useState(godowns[0]?.id || 'godown_main');
  const [destGodownId, setDestGodownId] = useState(godowns[0]?.id || 'godown_main');
  const [overheadRupees, setOverheadRupees] = useState('0');

  const loadBoms = async () => {
    const list = await inventoryAdvancedService.listBoms().catch(() => []);
    setBoms(list || []);
    if (!selectedBomId && list?.length > 0) setSelectedBomId(list[0].id);
  };

  useEffect(() => {
    void loadBoms();
    if (!fgItemId && stockItems.length > 0) setFgItemId(stockItems[0].id);
    if (!compItemId && stockItems.length > 0) setCompItemId(stockItems[Math.min(1, stockItems.length - 1)].id);
  }, [stockItems.length]);

  const handleAddComponent = () => {
    const qtyMilli = parseQty(compQty || '0');
    const item = stockItems.find((i) => i.id === compItemId);
    if (!item || qtyMilli <= 0) return;
    setLines((prev) => [...prev, { componentItemId: item.id, componentItemName: item.name, qtyMilli, scrapBp: 0 }]);
  };

  const handleSaveBom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const outputQtyMilli = parseQty(outputQty || '1');
      if (!fgItemId || !bomName.trim() || lines.length === 0) {
        onError('Enter BOM name, finished item, and at least one raw material line.');
        return;
      }
      const saved = await inventoryAdvancedService.saveBom({
        itemId: fgItemId,
        name: bomName.trim(),
        outputQtyMilli,
        lines
      });
      setBomName('');
      setLines([]);
      setSelectedBomId(saved.id);
      onStatus(`BOM "${saved.name}" saved cleanly.`);
      await loadBoms();
    } catch (err: any) {
      onError(err?.message || 'Failed to save BOM.');
    }
  };

  const handleProduce = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const producedQtyMilli = parseQty(produceQty || '0');
      if (!selectedBomId || producedQtyMilli <= 0) return;
      const res = await inventoryAdvancedService.executeManufacturing({
        bomId: selectedBomId,
        producedQtyMilli,
        sourceGodownId,
        destinationGodownId: destGodownId,
        overheadCostPaise: rupeesToPaise(overheadRupees || '0'),
        date: currentDate || new Date().toISOString().slice(0, 10)
      });
      onStatus(`Production posted! Total cost ${formatPaise(res.totalCostPaise)} (${formatPaise(res.unitRatePaise)} / unit).`);
      await refreshData();
    } catch (err: any) {
      onError(err?.message || 'Failed to post manufacturing journal.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleSaveBom} className="bg-surface border border-line rounded p-4 space-y-3">
          <div className="font-bold font-mono text-accent uppercase">Define Bill of Materials (BOM)</div>
          <div className="grid grid-cols-3 gap-2">
            <select aria-label="Finished good item" value={fgItemId} onChange={(e) => setFgItemId(e.target.value)} className="bg-app border border-line rounded p-1.5 font-mono text-fg">
              {stockItems.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <input type="text" aria-label="BOM name" value={bomName} onChange={(e) => setBomName(e.target.value)} placeholder="BOM Name (e.g. Standard)" className="bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <NumericTextInput maxDecimals={3} aria-label="BOM output qty" value={outputQty} onChange={(e) => setOutputQty(e.target.value)} placeholder="Out Qty" className="bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div className="flex items-center gap-2">
            <select aria-label="Raw material item" value={compItemId} onChange={(e) => setCompItemId(e.target.value)} className="flex-1 bg-app border border-line rounded p-1.5 font-mono text-fg">
              {stockItems.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <NumericTextInput maxDecimals={3} aria-label="Component qty" value={compQty} onChange={(e) => setCompQty(e.target.value)} className="w-20 bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <button type="button" onClick={handleAddComponent} className="px-2.5 py-1.5 rounded bg-app border border-line text-fg font-mono flex items-center gap-1">
              <Plus className="w-3 h-3" /><span>Add Raw Item</span>
            </button>
          </div>
          {lines.length > 0 && (
            <ul className="space-y-1 bg-app p-2 rounded border border-line">
              {lines.map((l, idx) => (
                <li key={idx} className="flex justify-between items-center font-mono">
                  <span>{l.componentItemName} × {(l.qtyMilli / 1000).toFixed(2)}</span>
                  <button type="button" onClick={() => setLines((p) => p.filter((_, i) => i !== idx))} className="text-danger"><Trash2 className="w-3 h-3" /></button>
                </li>
              ))}
            </ul>
          )}
          <button type="submit" disabled={!bomName.trim() || lines.length === 0} className="px-3.5 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono disabled:opacity-50">
            Save BOM Recipe
          </button>
        </form>

        <form onSubmit={handleProduce} className="bg-surface border border-line rounded p-4 space-y-3">
          <div className="flex items-center gap-2 font-bold font-mono text-accent uppercase">
            <Factory className="w-4 h-4" />
            <span>Manufacturing Journal (Consume Raw &rarr; Produce FG)</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">Select BOM</label>
              <select aria-label="Select BOM to manufacture" value={selectedBomId} onChange={(e) => setSelectedBomId(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg">
                {boms.length === 0 ? <option value="">No BOMs saved yet</option> : boms.map((b) => <option key={b.id} value={b.id}>{b.itemName} — {b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">Produce Qty</label>
              <NumericTextInput maxDecimals={3} aria-label="Produce quantity" value={produceQty} onChange={(e) => setProduceQty(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">Raw Godown</label>
              <select aria-label="Raw source godown" value={sourceGodownId} onChange={(e) => setSourceGodownId(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg">
                {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">FG Destination &amp; Overheads (₹)</label>
              <div className="flex gap-1.5">
                <select aria-label="FG destination godown" value={destGodownId} onChange={(e) => setDestGodownId(e.target.value)} className="flex-1 bg-app border border-line rounded p-1.5 font-mono text-fg">
                  {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <NumericTextInput maxDecimals={2} aria-label="Overhead cost rupees" value={overheadRupees} onChange={(e) => setOverheadRupees(e.target.value)} placeholder="₹" className="w-20 bg-app border border-line rounded p-1.5 font-mono text-fg" />
              </div>
            </div>
          </div>
          <button type="submit" disabled={!selectedBomId} className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono disabled:opacity-50">
            Execute Production
          </button>
        </form>
      </div>
    </div>
  );
};
