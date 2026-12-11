import React from 'react';
import type { BatchStock } from '../../../electron/engine/inventory/types';
import type { Godown, StockEntry, StockItem } from '../../types';
import { formatQty, parseQty } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

interface VoucherStockExtraCellsProps {
  idx: number;
  se: StockEntry;
  item?: StockItem;
  godowns: Godown[];
  availableBatches: BatchStock[];
  isOutwardVoucher: boolean;
  onUpdate: (idx: number, updates: Partial<StockEntry>) => void;
}

export const VoucherStockExtraCells: React.FC<VoucherStockExtraCellsProps> = ({
  idx,
  se,
  item,
  godowns,
  availableBatches,
  isOutwardVoucher,
  onUpdate
}) => {
  const { tm } = useTranslation();
  const itemBatches = availableBatches.filter(
    (b) => b.itemId === se.itemId && (!se.godownId || b.godownId === se.godownId) && b.currentQtyMilli > 0
  );

  return (
    <>
      <td className="py-1 px-2">
        <select
          aria-label="Line godown"
          value={se.godownId || item?.defaultGodownId || godowns[0]?.id || 'godown_main'}
          onChange={(e) => onUpdate(idx, { godownId: e.target.value })}
          className="bg-app border border-line rounded px-1.5 py-0.5 text-xs font-mono text-fg focus:outline-none"
        >
          {godowns.length === 0 && <option value="godown_main">{tm('Main Location')}</option>}
          {godowns.map((g) => (
            <option key={g.id} value={g.id}>{tm(g.name, g.localName)}</option>
          ))}
        </select>
      </td>
      <td className="py-1 px-2 space-y-1">
        {isOutwardVoucher && itemBatches.length > 0 && (
          <select
            aria-label="Select FEFO batch"
            value={itemBatches.some((b) => b.batchNo === se.batchNo) ? se.batchNo : ''}
            onChange={(e) => {
              const b = itemBatches.find((x) => x.batchNo === e.target.value);
              if (b) {
                onUpdate(idx, { batchNo: b.batchNo, expiryDate: b.expiryDate, mfgDate: b.mfgDate || undefined });
              }
            }}
            className="w-28 block bg-app border border-accent rounded px-1 py-0.5 text-[11px] font-mono text-fg"
          >
            <option value="">FEFO Batch...</option>
            {itemBatches.map((b) => (
              <option key={b.batchId} value={b.batchNo}>
                {b.batchNo} ({formatQty(b.currentQtyMilli)} · Exp {b.expiryDate})
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          placeholder="Batch #"
          aria-label="Batch number"
          value={se.batchNo || ''}
          onChange={(e) => onUpdate(idx, { batchNo: e.target.value })}
          className="w-24 bg-app border border-line rounded px-1.5 py-0.5 text-xs font-mono text-fg"
        />
        {se.batchNo && (
          <input
            type="date"
            aria-label="Batch expiry"
            value={se.expiryDate || ''}
            onChange={(e) => onUpdate(idx, { expiryDate: e.target.value })}
            className="w-24 block bg-app border border-line rounded px-1 py-0.5 text-[11px] font-mono text-fg-muted"
          />
        )}
      </td>
      <td className="py-1 px-2 text-right">
        <NumericTextInput
          maxDecimals={3}
          aria-label="Free Quantity"
          value={se.freeQty || 0}
          onChange={(e) => {
            try {
              const fm = parseQty(e.target.value);
              onUpdate(idx, { freeQty: fm / 1000, freeQtyMilli: fm });
            } catch { /* ignore */ }
          }}
          className="w-14 bg-app border border-line rounded px-1 py-0.5 text-right font-mono text-fg"
        />
      </td>
      <td className="py-1 px-2">
        <input
          type="text"
          aria-label="Serial numbers"
          placeholder="SN1, SN2"
          value={(se.serialNos || []).join(', ')}
          onChange={(e) =>
            onUpdate(idx, {
              serialNos: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            })
          }
          className="w-24 bg-app border border-line rounded px-1.5 py-0.5 text-xs font-mono text-fg"
        />
      </td>
    </>
  );
};
