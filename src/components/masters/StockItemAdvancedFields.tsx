import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { Godown, Unit } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

export interface StockAdvancedState {
  valuationMethod: string;
  mrpRupees: string;
  minStockQty: string;
  reorderLevelQty: string;
  reorderQty: string;
  minOrderQty: string;
  alternateUnitId: string;
  alternateUnitFactor: string;
  defaultGodownId: string;
  barcode: string;
  trackBatches: boolean;
  trackExpiry: boolean;
  trackSerials: boolean;
}

interface StockItemAdvancedFieldsProps {
  value: StockAdvancedState;
  onChange: (patch: Partial<StockAdvancedState>) => void;
  units: Unit[];
  godowns: Godown[];
  primaryUnitId: string;
  companyDefaultMethod?: string;
}

export const StockItemAdvancedFields: React.FC<StockItemAdvancedFieldsProps> = ({
  value,
  onChange,
  units,
  godowns,
  primaryUnitId,
  companyDefaultMethod = 'FIFO'
}) => {
  const { tr } = useTranslation();
  const [open, setOpen] = useState(
    Boolean(
      (value.valuationMethod && value.valuationMethod !== 'DEFAULT') ||
      value.mrpRupees ||
      value.reorderLevelQty ||
      value.barcode ||
      value.alternateUnitId ||
      value.trackBatches ||
      value.trackSerials ||
      value.trackExpiry
    )
  );

  const methodLabel = (m: string) => {
    switch (m) {
      case 'LIFO': return 'LIFO (Last-In, First-Out)';
      case 'WEIGHTED_AVG': return 'Weighted Average';
      case 'LAST_PURCHASE': return 'Last Purchase Rate';
      case 'STANDARD': return 'Standard Cost';
      case 'AT_ZERO_COST': return 'At Zero Cost';
      default: return 'FIFO (First-In, First-Out)';
    }
  };

  return (
    <div className="border border-line rounded-md bg-surface/50 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-accent hover:bg-surface"
      >
        <span>{tr('Inventory Costing, Reorder, Barcode & Batch Controls')}</span>
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {open && (
        <div className="p-3 border-t border-line space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Costing / Valuation Method')}</label>
              <select
                aria-label="Costing Valuation Method"
                value={value.valuationMethod}
                onChange={(e) => onChange({ valuationMethod: e.target.value })}
                className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg focus:outline-none focus:border-accent"
              >
                <option value="DEFAULT">Company Default ({methodLabel(companyDefaultMethod)})</option>
                <option value="FIFO">FIFO (First-In, First-Out)</option>
                <option value="LIFO">LIFO (Last-In, First-Out)</option>
                <option value="WEIGHTED_AVG">Weighted Average</option>
                <option value="LAST_PURCHASE">Last Purchase Rate</option>
                <option value="STANDARD">Standard Cost</option>
                <option value="AT_ZERO_COST">At Zero Cost (Samples/Consignment)</option>
              </select>
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('MRP (₹)')}</label>
              <NumericTextInput
                maxDecimals={2}
                value={value.mrpRupees}
                onChange={(e) => onChange({ mrpRupees: e.target.value })}
                placeholder="0.00"
                className="w-full bg-app border border-line rounded px-2.5 py-1.5 font-mono text-fg"
              />
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Barcode / EAN / SKU')}</label>
              <input
                type="text"
                value={value.barcode}
                onChange={(e) => onChange({ barcode: e.target.value })}
                placeholder="Scan or enter barcode"
                className="w-full bg-app border border-line rounded px-2.5 py-1.5 font-mono text-fg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Min Stock Alert')}</label>
              <NumericTextInput maxDecimals={3} value={value.minStockQty}
                onChange={(e) => onChange({ minStockQty: e.target.value })} placeholder="0"
                className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Reorder Level')}</label>
              <NumericTextInput maxDecimals={3} value={value.reorderLevelQty}
                onChange={(e) => onChange({ reorderLevelQty: e.target.value })} placeholder="0"
                className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Reorder Qty')}</label>
              <NumericTextInput maxDecimals={3} value={value.reorderQty}
                onChange={(e) => onChange({ reorderQty: e.target.value })} placeholder="0"
                className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Min Order Qty')}</label>
              <NumericTextInput maxDecimals={3} value={value.minOrderQty}
                onChange={(e) => onChange({ minOrderQty: e.target.value })} placeholder="0"
                className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Alternate Unit')}</label>
              <select
                value={value.alternateUnitId}
                onChange={(e) => onChange({ alternateUnitId: e.target.value })}
                className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
              >
                <option value="">{tr('(None)')}</option>
                {units.filter((u) => u.id !== primaryUnitId).map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('1 Primary = ? Alternate')}</label>
              <NumericTextInput maxDecimals={3} value={value.alternateUnitFactor}
                onChange={(e) => onChange({ alternateUnitFactor: e.target.value })} placeholder="e.g. 12"
                className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Default Godown')}</label>
              <select
                value={value.defaultGodownId}
                onChange={(e) => onChange({ defaultGodownId: e.target.value })}
                className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
              >
                <option value="">{tr('(Company Default)')}</option>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={value.trackBatches}
                onChange={(e) => onChange({ trackBatches: e.target.checked })} />
              <span>{tr('Maintain Batches / Lots')}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={value.trackExpiry}
                onChange={(e) => onChange({ trackExpiry: e.target.checked, trackBatches: e.target.checked ? true : value.trackBatches })} />
              <span>{tr('Track Mfg & Expiry Dates')}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={value.trackSerials}
                onChange={(e) => onChange({ trackSerials: e.target.checked })} />
              <span>{tr('Track Serial / IMEI Numbers')}</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
