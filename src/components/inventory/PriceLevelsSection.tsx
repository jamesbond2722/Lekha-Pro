import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  createPriceLevelEntry,
  fetchPriceLevels,
  fetchPriceListItems,
  savePriceListItem
} from '../../services/voucherExtrasService';
import { formatPaise, parseQty, rupeesToPaise } from '../../utils/formatters';
import { Plus, Tag } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

export const PriceLevelsSection: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const { stockItems = [], currentDate } = useApp();
  const [levels, setLevels] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<any[]>([]);
  const [levelName, setLevelName] = useState('');
  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [itemId, setItemId] = useState(stockItems[0]?.id || '');
  const [fromQty, setFromQty] = useState('1');
  const [rateRupees, setRateRupees] = useState('');
  const [discountPct, setDiscountPct] = useState('0');

  const loadData = async () => {
    const [lvls, rows] = await Promise.all([fetchPriceLevels(), fetchPriceListItems()]);
    setLevels(lvls || []);
    setItems(rows || []);
    if (!selectedLevelId && lvls?.length > 0) setSelectedLevelId(lvls[0].id);
    if (!itemId && stockItems.length > 0) setItemId(stockItems[0].id);
  };

  useEffect(() => {
    void loadData();
  }, [stockItems.length]);

  const handleAddLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!levelName.trim()) return;
    const created = await createPriceLevelEntry(levelName.trim());
    setLevelName('');
    if (created?.id) setSelectedLevelId(created.id);
    onStatus(`Price Level "${levelName.trim()}" created.`);
    await loadData();
  };

  const handleAddSlab = async (e: React.FormEvent) => {
    e.preventDefault();
    const ratePaise = rupeesToPaise(rateRupees);
    if (!selectedLevelId || !itemId || ratePaise <= 0) return;
    await savePriceListItem({
      levelId: selectedLevelId,
      itemId,
      fromQtyMilli: parseQty(fromQty || '1'),
      ratePaise,
      effectiveFrom: currentDate || '2026-04-01',
      discountBp: Math.round((parseFloat(discountPct || '0') || 0) * 100)
    });
    setRateRupees('');
    onStatus('Price list slab saved.');
    await loadData();
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <form onSubmit={handleAddLevel} className="bg-surface border border-line rounded p-3 flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-[11px] text-fg-muted mb-1">New Price Level</label>
            <input
              type="text"
              aria-label="Price level name"
              value={levelName}
              onChange={(e) => setLevelName(e.target.value)}
              placeholder="e.g. Wholesale, Dealer"
              className="w-full bg-app border border-line rounded px-2.5 py-1.5 font-mono text-fg"
            />
          </div>
          <button
            type="submit"
            disabled={!levelName.trim()}
            className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Level</span>
          </button>
        </form>

        <form onSubmit={handleAddSlab} className="lg:col-span-2 bg-surface border border-line rounded p-3 flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Level</label>
            <select aria-label="Select price level" value={selectedLevelId} onChange={(e) => setSelectedLevelId(e.target.value)} className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg">
              {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] text-fg-muted mb-1">Stock Item</label>
            <select aria-label="Price list stock item" value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full bg-app border border-line rounded px-2 py-1.5 font-mono text-fg">
              {stockItems.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">From Qty</label>
            <NumericTextInput maxDecimals={3} aria-label="Slab from qty" value={fromQty} onChange={(e) => setFromQty(e.target.value)} className="w-20 bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Rate (₹)</label>
            <NumericTextInput maxDecimals={2} aria-label="Slab rate rupees" value={rateRupees} onChange={(e) => setRateRupees(e.target.value)} placeholder="100" className="w-24 bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Disc %</label>
            <NumericTextInput maxDecimals={2} aria-label="Slab discount percent" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} className="w-16 bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          </div>
          <button
            type="submit"
            disabled={!selectedLevelId || !itemId || rupeesToPaise(rateRupees) <= 0}
            className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Save Rate</span>
          </button>
        </form>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5">Price Level</th>
              <th className="p-2.5">Item</th>
              <th className="p-2.5 text-right">From Qty</th>
              <th className="p-2.5 text-right">Rate</th>
              <th className="p-2.5 text-right">Discount</th>
              <th className="p-2.5">Effective From</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-fg-muted">No price list slabs configured yet. Add a Price Level and item rate above.</td></tr>
            ) : (
              items.map((r) => (
                <tr key={r.id}>
                  <td className="p-2.5 font-bold text-accent">{r.levelName}</td>
                  <td className="p-2.5 font-semibold">{r.itemName}</td>
                  <td className="p-2.5 text-right font-num">{(r.fromQtyMilli / 1000).toFixed(2)}</td>
                  <td className="p-2.5 text-right font-num font-bold">{formatPaise(r.ratePaise)}</td>
                  <td className="p-2.5 text-right font-mono">{((r.discountBp || 0) / 100).toFixed(1)}%</td>
                  <td className="p-2.5 font-mono text-fg-muted">{r.effectiveFrom}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
