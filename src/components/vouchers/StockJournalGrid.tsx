import React from 'react';
import { StockEntry } from '../../types';
import { formatPaise, generateId, paiseToRupees, parseQty, rupeesToPaise } from '../../utils/formatters';
import { VoucherFormReturn } from './useVoucherForm';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { SearchableSelect } from '../common/SearchableSelect';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';
import { useAlterMaster } from '../masters/useAlterMaster';

interface StockJournalGridProps {
  form: VoucherFormReturn;
}

export const StockJournalGrid: React.FC<StockJournalGridProps> = ({ form }) => {
  const { tr, tm } = useTranslation();
  const { alterStockItem, modal: alterModal } = useAlterMaster();
  const { activeType, stockItems = [], godowns = [], stockEntries = [], setStockEntries } = form;
  const outRows = stockEntries.map((s, idx) => ({ s, idx })).filter((x) => x.s.movementType !== 'IN');
  const inRows = stockEntries.map((s, idx) => ({ s, idx })).filter((x) => x.s.movementType === 'IN');

  const addSideRow = (movementType: 'IN' | 'OUT') => {
    const entry: StockEntry = {
      id: generateId('se'),
      itemId: '',
      itemName: '',
      hsnCode: '',
      qty: 0,
      qtyMilli: 0,
      unitSymbol: 'Nos',
      ratePaise: 0,
      amountPaise: 0,
      gstRatePercent: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalPaise: 0,
      godownId: movementType === 'IN' ? (godowns[1]?.id || godowns[0]?.id || 'godown_main') : (godowns[0]?.id || 'godown_main'),
      movementType
    };
    setStockEntries([...stockEntries, entry]);
  };

  const updateRow = (idx: number, patch: Partial<StockEntry>) => {
    const next = [...stockEntries];
    const row = { ...next[idx], ...patch };
    const qMilli = patch.qtyMilli !== undefined ? patch.qtyMilli : Math.round((row.qty || 0) * 1000);
    row.qtyMilli = qMilli;
    row.qty = qMilli / 1000;
    row.amountPaise = Math.round((qMilli * (row.ratePaise || 0)) / 1000);
    row.totalPaise = row.amountPaise;
    next[idx] = row;
    setStockEntries(next);
  };

  const mirrorToTransfer = () => {
    const destGodownId = godowns[1]?.id || godowns[0]?.id || 'godown_main';
    const destRows: StockEntry[] = outRows.map(({ s }) => ({
      ...s,
      id: generateId('se'),
      movementType: 'IN',
      godownId: destGodownId
    }));
    setStockEntries([...outRows.map((o) => o.s), ...destRows]);
  };

  const renderPanel = (title: string, side: 'OUT' | 'IN', rows: Array<{ s: StockEntry; idx: number }>) => (
    <div className="bg-surface border border-line rounded-lg overflow-hidden flex flex-col">
      <div className="px-3 py-2 bg-app border-b border-line flex items-center justify-between">
        <span className="text-xs font-bold uppercase font-mono text-fg">{title}</span>
        {!form.isDisplayMode && (
          <button
            type="button"
            onClick={() => addSideRow(side)}
            className="text-xs text-accent font-mono flex items-center gap-1 hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Item ({side})</span>
          </button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-app border-b border-line text-fg-muted font-mono uppercase">
              <th className="py-1.5 px-2">Item</th>
              <th className="py-1.5 px-2">Godown</th>
              <th className="py-1.5 px-2 text-right">Qty</th>
              <th className="py-1.5 px-2 text-right">Rate (₹)</th>
              <th className="py-1.5 px-2 text-right">Value (₹)</th>
              {!form.isDisplayMode && <th className="py-1.5 px-1 text-center">Del</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-5 text-center text-fg-muted">
                  No items on {side} side.
                </td>
              </tr>
            ) : (
              rows.map(({ s, idx }) => (
                <tr key={s.id}>
                  <td className="py-1.5 px-2 min-w-[160px]">
                    <SearchableSelect
                      ariaLabel={`${side} stock item`}
                      value={s.itemId}
                      onAlter={alterStockItem}
                      options={stockItems.map((it) => {
                        const loc = tm(it.name, it.localName);
                        return {
                          id: it.id,
                          label: loc,
                          subLabel: tm(it.unitSymbol),
                          searchText: `${it.name} ${loc} ${it.hsnCode || ''}`
                        };
                      })}
                      onChange={(id) => {
                        const it = stockItems.find((i) => i.id === id);
                        if (it) {
                          updateRow(idx, {
                            itemId: it.id,
                            itemName: it.name,
                            unitSymbol: it.unitSymbol,
                            ratePaise: it.standardPurchasePricePaise || it.openingRatePaise || 0
                          });
                        }
                      }}
                      placeholder="Search stock item..."
                      className="font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <select
                      aria-label={`${side} godown`}
                      value={s.godownId || 'godown_main'}
                      onChange={(e) => updateRow(idx, { godownId: e.target.value })}
                      className="w-full bg-app border border-line rounded px-1.5 py-1 font-mono text-fg"
                    >
                      {godowns.length === 0 && <option value="godown_main">{tm('Main Location')}</option>}
                      {godowns.map((g) => (
                        <option key={g.id} value={g.id}>{tm(g.name, g.localName)}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <NumericTextInput
                      maxDecimals={3}
                      value={s.qty}
                      onChange={(e) => {
                        try {
                          const qm = parseQty(e.target.value);
                          updateRow(idx, { qtyMilli: qm, qty: qm / 1000 });
                        } catch { /* ignore */ }
                      }}
                      className="w-16 bg-app border border-line rounded px-1.5 py-1 text-right font-mono text-fg"
                    />
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <NumericTextInput
                      maxDecimals={2}
                      value={paiseToRupees(s.ratePaise)}
                      onChange={(e) => updateRow(idx, { ratePaise: rupeesToPaise(e.target.value) })}
                      className="w-20 bg-app border border-line rounded px-1.5 py-1 text-right font-mono text-fg"
                    />
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-bold text-fg">
                    {formatPaise(s.amountPaise, false)}
                  </td>
                  {!form.isDisplayMode && (
                    <td className="py-1.5 px-1 text-center">
                      <button
                        type="button"
                        onClick={() => setStockEntries(stockEntries.filter((_, i) => i !== idx))}
                        className="text-danger p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {!form.isDisplayMode && activeType === 'Stock Journal' && outRows.length > 0 && inRows.length === 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={mirrorToTransfer}
            className="text-xs px-3 py-1.5 rounded bg-surface border border-accent text-accent font-mono font-bold flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>Mirror Consumption to Destination Godown (Transfer)</span>
          </button>
        </div>
      )}
      <div className={`grid gap-4 ${activeType === 'Physical Stock' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {renderPanel(activeType === 'Physical Stock' ? 'Physical Stock Adjustment' : 'Source (Consumption / Godown OUT)', 'OUT', outRows)}
        {activeType !== 'Physical Stock' && renderPanel('Destination (Production / Godown IN)', 'IN', inRows)}
      </div>
      {alterModal}
    </div>
  );
};
