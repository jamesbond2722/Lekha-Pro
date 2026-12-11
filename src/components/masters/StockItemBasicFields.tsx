import React from 'react';
import type { StockCategory, StockGroup, Unit } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import { HsnAutoSuggestInput } from './hsn/HsnAutoSuggestInput';
import { statutoryService } from '../../services/statutoryService';

interface StockItemBasicFieldsProps {
  itemName: string;
  setItemName: (v: string) => void;
  localName: string;
  setLocalName: (v: string) => void;
  alias: string;
  setAlias: (v: string) => void;
  stockGroupId: string;
  setStockGroupId: (v: string) => void;
  stockCategoryId: string;
  setStockCategoryId: (v: string) => void;
  hsnCode: string;
  setHsnCode: (v: string) => void;
  unitId: string;
  setUnitId: (v: string) => void;
  stockGroups: StockGroup[];
  categories: StockCategory[];
  units: Unit[];
}

export const StockItemBasicFields: React.FC<StockItemBasicFieldsProps> = ({
  itemName,
  setItemName,
  localName,
  setLocalName,
  alias,
  setAlias,
  stockGroupId,
  setStockGroupId,
  stockCategoryId,
  setStockCategoryId,
  hsnCode,
  setHsnCode,
  unitId,
  setUnitId,
  stockGroups,
  categories,
  units
}) => {
  const { tr, tm } = useTranslation();

  return (
    <>
      <div>
        <label className="block text-xs font-bold uppercase text-accent font-mono mb-1">
          {tr('Stock Item Name *')}
        </label>
        <input
          type="text"
          required
          autoFocus
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder="e.g. Lenovo ThinkPad T14 Laptop"
          className="w-full bg-app border border-line focus:border-accent rounded px-3 py-1.5 text-sm text-fg focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-fg-muted mb-1">{tr('Local Script Name (Optional)')}</label>
        <input
          type="text"
          value={localName}
          onChange={(e) => setLocalName(e.target.value)}
          placeholder={tr('e.g. ಕಾವೇರಿ ಏಜೆನ್ಸೀಸ್ / हिंदी नाम')}
          className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg focus:outline-none focus:border-accent"
        />
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">{tr('Alias / SKU')}</label>
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="SKU-101"
            className="w-full bg-app border border-line rounded px-2.5 py-1.5 text-fg focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">{tr('Stock Group')}</label>
          <select
            value={stockGroupId}
            onChange={(e) => setStockGroupId(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg focus:outline-none"
          >
            <option value="">{tr('Primary')}</option>
            {stockGroups.map((g) => (
              <option key={g.id} value={g.id}>{tm(g.name, g.localName)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">{tr('Stock Category')}</label>
          <select
            value={stockCategoryId}
            onChange={(e) => setStockCategoryId(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg focus:outline-none"
          >
            <option value="">{tr('(None / Default)')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{tm(c.name)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">{tr('HSN / SAC Code')}</label>
          <HsnAutoSuggestInput
            value={hsnCode}
            onChange={(code) => setHsnCode(code)}
            placeholder="8471"
            api={{ hsnSearch: statutoryService.hsnSearch, hsnGetByCode: statutoryService.hsnGetByCode }}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">{tr('Unit of Measure')}</label>
          <select
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg focus:outline-none"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.symbol}) {u.isCompound ? '[Compound]' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
};
