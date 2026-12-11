import React from 'react';
import { Unit, StockCategory, Godown } from '../../types';
import { KeyboardList } from '../common/KeyboardList';
import { Edit3, Trash2 } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface UnitsTableProps {
  units: Unit[];
  onEsc: () => void;
  onAlter?: (unit: Unit) => void;
  onDelete?: (unit: Unit) => void;
}

export const MastersUnitsTable: React.FC<UnitsTableProps> = ({
  units,
  onEsc,
  onAlter,
  onDelete
}) => {
  const { tr, tm } = useTranslation();
  return (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-surface border-b border-line text-xs font-mono text-fg-muted uppercase">
          <th className="py-2.5 px-3">{tr('Symbol')}</th>
          <th className="py-2.5 px-3">{tr('Formal Name')}</th>
          <th className="py-2.5 px-3">{tr('Type')}</th>
          <th className="py-2.5 px-3">{tr('Conversion / Relationship')}</th>
          <th className="py-2.5 px-3 text-center">{tr('Decimals')}</th>
          <th className="py-2.5 px-2 text-right">{tr('Actions')}</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-line"
        items={units}
        getKey={(u) => u.id}
        getText={(u) => u.symbol}
        onEnter={onAlter}
        onEsc={onEsc}
        emptyMessage="No units defined."
        renderItem={(u, idx, isSelected) => (
          <tr
            key={u.id}
            onClick={() => onAlter?.(u)}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-surface ring-1 ring-accent font-semibold text-fg' : 'hover:bg-surface'
            }`}
          >
            <td className="py-2 px-3 font-bold font-mono text-accent flex items-center gap-1.5">
              {isSelected && <span className="text-accent">▶</span>}
              <span>{tm(u.symbol)}</span>
            </td>
            <td className="py-2 px-3 font-semibold text-fg">{tm(u.formalName || u.name)}</td>
            <td className="py-2 px-3">
              <span
                className={`px-1.5 py-0.5 rounded text-xs font-mono font-bold uppercase ${
                  u.isCompound ? 'bg-app text-accent border border-accent' : 'bg-surface text-fg-muted'
                }`}
              >
                {u.isCompound ? 'Compound' : 'Simple'}
              </span>
            </td>
            <td className="py-2 px-3 font-mono text-fg-muted">
              {u.isCompound ? (
                <span className="text-success font-semibold">
                  1 {u.firstUnitSymbol || u.symbol} = {u.conversionFactor} {u.secondUnitSymbol}
                </span>
              ) : (
                <span className="text-fg-muted">-</span>
              )}
            </td>
            <td className="py-2 px-3 text-center font-mono text-fg-muted">{u.decimalPlaces}</td>
            <td className="py-2 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onAlter && (
                  <button
                    type="button"
                    title="Alter Unit"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(u);
                    }}
                    className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    title="Delete Unit"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(u);
                    }}
                    className="p-1 hover:text-danger text-fg-muted hover:bg-surface rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </td>
          </tr>
        )}
      />
    </table>
  </div>
  );
};

interface CategoriesTableProps {
  categories: StockCategory[];
  onEsc: () => void;
  onAlter?: (cat: StockCategory) => void;
  onDelete?: (cat: StockCategory) => void;
}

export const MastersCategoriesTable: React.FC<CategoriesTableProps> = ({
  categories,
  onEsc,
  onAlter,
  onDelete
}) => {
  const { tr, tm } = useTranslation();
  return (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-surface border-b border-line text-xs font-mono text-fg-muted uppercase">
          <th className="py-2.5 px-3">{tr('Category Name')}</th>
          <th className="py-2.5 px-3">{tr('Created Date')}</th>
          <th className="py-2.5 px-2 text-right">{tr('Actions')}</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-line"
        items={categories}
        getKey={(c) => c.id}
        getText={(c) => c.name}
        onEnter={onAlter}
        onEsc={onEsc}
        emptyMessage="No stock categories found."
        renderItem={(c, idx, isSelected) => (
          <tr
            key={c.id}
            onClick={() => onAlter?.(c)}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-surface ring-1 ring-accent font-semibold text-fg' : 'hover:bg-surface'
            }`}
          >
            <td className="py-2 px-3 text-fg font-semibold flex items-center gap-1.5">
              {isSelected && <span className="text-accent">▶</span>}
              <span>{tm(c.name)}</span>
            </td>
            <td className="py-2 px-3 font-mono text-fg-muted text-xs">
              {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '-'}
            </td>
            <td className="py-2 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onAlter && (
                  <button
                    type="button"
                    title="Alter Category"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(c);
                    }}
                    className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    title="Delete Category"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(c);
                    }}
                    className="p-1 hover:text-danger text-fg-muted hover:bg-surface rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </td>
          </tr>
        )}
      />
    </table>
  </div>
  );
};

interface GodownsTableProps {
  godowns: Godown[];
  onEsc: () => void;
  onAlter?: (godown: Godown) => void;
  onDelete?: (godown: Godown) => void;
}

export const MastersGodownsTable: React.FC<GodownsTableProps> = ({
  godowns,
  onEsc,
  onAlter,
  onDelete
}) => {
  const { tr, tm } = useTranslation();
  return (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-surface border-b border-line text-xs font-mono text-fg-muted uppercase">
          <th className="py-2.5 px-3">{tr('Godown / Warehouse Name')}</th>
          <th className="py-2.5 px-3">{tr('Physical Location / Address')}</th>
          <th className="py-2.5 px-3 text-center">{tr('Status')}</th>
          <th className="py-2.5 px-2 text-right">{tr('Actions')}</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-line"
        items={godowns}
        getKey={(g) => g.id}
        getText={(g) => g.name}
        onEnter={onAlter}
        onEsc={onEsc}
        emptyMessage="No godowns found."
        renderItem={(g, idx, isSelected) => (
          <tr
            key={g.id}
            onClick={() => onAlter?.(g)}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-surface ring-1 ring-accent font-semibold text-fg' : 'hover:bg-surface'
            }`}
          >
            <td className="py-2 px-3 text-fg font-semibold flex items-center gap-1.5">
              {isSelected && <span className="text-accent">▶</span>}
              <span>{tm(g.name, g.localName)}</span>
            </td>
            <td className="py-2 px-3 text-fg-muted font-mono text-xs">{g.location || '-'}</td>
            <td className="py-2 px-3 text-center">
              {g.isDefault ? (
                <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-app text-accent border border-accent">
                  Default (Primary)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-xs font-mono text-fg-muted bg-surface">
                  Secondary
                </span>
              )}
            </td>
            <td className="py-2 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onAlter && (
                  <button
                    type="button"
                    title="Alter Godown"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(g);
                    }}
                    className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && !g.isDefault && (
                  <button
                    type="button"
                    title="Delete Godown"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(g);
                    }}
                    className="p-1 hover:text-danger text-fg-muted hover:bg-surface rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </td>
          </tr>
        )}
      />
    </table>
  </div>
  );
};
