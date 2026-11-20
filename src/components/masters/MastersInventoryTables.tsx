import React from 'react';
import { Unit, StockCategory, Godown } from '../../types';
import { KeyboardList } from '../common/KeyboardList';
import { Edit3, Trash2 } from 'lucide-react';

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
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Symbol</th>
          <th className="py-2.5 px-3">Formal Name</th>
          <th className="py-2.5 px-3">Type</th>
          <th className="py-2.5 px-3">Conversion / Relationship</th>
          <th className="py-2.5 px-3 text-center">Decimals</th>
          <th className="py-2.5 px-2 text-right">Actions</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={units}
        getKey={(u) => u.id}
        getText={(u) => u.symbol}
        onEnter={onAlter}
        onEsc={onEsc}
        emptyMessage="No units defined."
        renderItem={(u, idx, isSelected) => (
          <tr
            key={u.id}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
            }`}
          >
            <td className="py-2 px-3 font-bold font-mono text-amber-300 flex items-center gap-1.5">
              {isSelected && <span className="text-[#F7B500]">▶</span>}
              <span>{u.symbol}</span>
            </td>
            <td className="py-2 px-3 font-semibold text-white">{u.formalName || u.name}</td>
            <td className="py-2 px-3">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  u.isCompound ? 'bg-purple-950 text-purple-300 border border-purple-800' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {u.isCompound ? 'Compound' : 'Simple'}
              </span>
            </td>
            <td className="py-2 px-3 font-mono text-slate-300">
              {u.isCompound ? (
                <span className="text-emerald-400 font-semibold">
                  1 {u.firstUnitSymbol || u.symbol} = {u.conversionFactor} {u.secondUnitSymbol}
                </span>
              ) : (
                <span className="text-slate-500">-</span>
              )}
            </td>
            <td className="py-2 px-3 text-center font-mono text-slate-300">{u.decimalPlaces}</td>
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
                    className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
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
                    className="p-1 hover:text-rose-400 text-slate-400 hover:bg-slate-700 rounded"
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
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Category Name</th>
          <th className="py-2.5 px-3">Created Date</th>
          <th className="py-2.5 px-2 text-right">Actions</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={categories}
        getKey={(c) => c.id}
        getText={(c) => c.name}
        onEnter={onAlter}
        onEsc={onEsc}
        emptyMessage="No stock categories found."
        renderItem={(c, idx, isSelected) => (
          <tr
            key={c.id}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
            }`}
          >
            <td className="py-2 px-3 text-white font-semibold flex items-center gap-1.5">
              {isSelected && <span className="text-[#F7B500]">▶</span>}
              <span>{c.name}</span>
            </td>
            <td className="py-2 px-3 font-mono text-slate-400 text-[11px]">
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
                    className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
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
                    className="p-1 hover:text-rose-400 text-slate-400 hover:bg-slate-700 rounded"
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
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Godown / Warehouse Name</th>
          <th className="py-2.5 px-3">Physical Location / Address</th>
          <th className="py-2.5 px-3 text-center">Status</th>
          <th className="py-2.5 px-2 text-right">Actions</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={godowns}
        getKey={(g) => g.id}
        getText={(g) => g.name}
        onEnter={onAlter}
        onEsc={onEsc}
        emptyMessage="No godowns found."
        renderItem={(g, idx, isSelected) => (
          <tr
            key={g.id}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
            }`}
          >
            <td className="py-2 px-3 text-white font-semibold flex items-center gap-1.5">
              {isSelected && <span className="text-[#F7B500]">▶</span>}
              <span>{g.name}</span>
            </td>
            <td className="py-2 px-3 text-slate-300 font-mono text-[11px]">{g.location || '-'}</td>
            <td className="py-2 px-3 text-center">
              {g.isDefault ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-700">
                  Default (Primary)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono text-slate-400 bg-slate-800">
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
                    className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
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
                    className="p-1 hover:text-rose-400 text-slate-400 hover:bg-slate-700 rounded"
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
