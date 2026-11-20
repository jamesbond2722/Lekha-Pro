import React from 'react';
import { Ledger, StockItem, AccountGroup, Unit } from '../../types';
import { formatPaise } from '../../utils/formatters';
import { KeyboardList } from '../common/KeyboardList';
import { Edit3, Trash2 } from 'lucide-react';

interface LedgersTableProps {
  ledgers: Ledger[];
  onEsc: () => void;
  onEnter?: (ledger: Ledger) => void;
  onAlter?: (ledger: Ledger) => void;
  onDelete?: (ledger: Ledger) => void;
}

export const MastersLedgersTable: React.FC<LedgersTableProps> = ({
  ledgers,
  onEsc,
  onEnter,
  onAlter,
  onDelete
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Ledger Name</th>
          <th className="py-2.5 px-3">Parent Group</th>
          <th className="py-2.5 px-2">GSTIN</th>
          <th className="py-2.5 px-2">State</th>
          <th className="py-2.5 px-3 text-right">Opening Balance</th>
          <th className="py-2.5 px-2 text-right">Actions</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={ledgers}
        getKey={(l) => l.id}
        getText={(l) => l.name}
        onEnter={onEnter || onAlter}
        onEsc={onEsc}
        emptyMessage="No ledgers found."
        renderItem={(l, idx, isSelected) => (
          <tr
            key={l.id}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
            }`}
          >
            <td className="py-2 px-3 text-white flex items-center gap-1.5">
              {isSelected && <span className="text-[#F7B500] font-bold">▶</span>}
              <span>{l.name}</span>
            </td>
            <td className="py-2 px-3 text-amber-300 font-mono text-[11px]">{l.groupName || l.groupId}</td>
            <td className="py-2 px-2 font-mono text-slate-300 text-[11px]">{l.gstin || '-'}</td>
            <td className="py-2 px-2 text-slate-300 text-[11px]">{l.state ? `${l.state} (${l.stateCode})` : '-'}</td>
            <td className="py-2 px-3 text-right font-mono font-bold text-white">
              {l.openingBalancePaise > 0 ? `${formatPaise(l.openingBalancePaise)} ${l.openingBalanceType}` : '-'}
            </td>
            <td className="py-2 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onAlter && (
                  <button
                    type="button"
                    title="Alter Ledger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(l);
                    }}
                    className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && !l.isReserved && (
                  <button
                    type="button"
                    title="Delete Ledger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(l);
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

interface StockTableProps {
  items: StockItem[];
  onEsc: () => void;
  onEnter?: (item: StockItem) => void;
}

export const MastersStockTable: React.FC<StockTableProps> = ({ items, onEsc, onEnter }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Item Name</th>
          <th className="py-2.5 px-2">Alias / SKU</th>
          <th className="py-2.5 px-2">HSN Code</th>
          <th className="py-2.5 px-2 text-center">Unit</th>
          <th className="py-2.5 px-2 text-center">GST %</th>
          <th className="py-2.5 px-3 text-right">Standard Pur. Rate</th>
          <th className="py-2.5 px-3 text-right">Standard Sell Rate</th>
          <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Current Qty</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={items}
        getKey={(s) => s.id}
        getText={(s) => s.name}
        onEnter={onEnter}
        onEsc={onEsc}
        emptyMessage="No stock items found."
        renderItem={(item, idx, isSelected) => (
          <tr
            key={item.id}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
            }`}
          >
            <td className="py-2 px-3 text-white flex items-center gap-1.5">
              {isSelected && <span className="text-[#F7B500] font-bold">▶</span>}
              <span>{item.name}</span>
            </td>
            <td className="py-2 px-2 font-mono text-slate-400">{item.alias || '-'}</td>
            <td className="py-2 px-2 font-mono text-amber-300">{item.hsnCode}</td>
            <td className="py-2 px-2 text-center font-mono text-slate-300">{item.unitSymbol}</td>
            <td className="py-2 px-2 text-center font-mono text-emerald-400 font-bold">{item.gstRatePercent}%</td>
            <td className="py-2 px-3 text-right font-mono text-slate-300">{formatPaise(item.standardPurchasePricePaise)}</td>
            <td className="py-2 px-3 text-right font-mono font-bold text-white">{formatPaise(item.standardSellingPricePaise)}</td>
            <td className="py-2 px-3 text-right font-mono font-bold text-sky-300 bg-[#0F2236]/70">
              {item.currentQty} {item.unitSymbol}
            </td>
          </tr>
        )}
      />
    </table>
  </div>
);

interface GroupsTableProps {
  groups: AccountGroup[];
  onEsc: () => void;
  onAlter?: (group: AccountGroup) => void;
  onDelete?: (group: AccountGroup) => void;
}

export const MastersGroupsTable: React.FC<GroupsTableProps> = ({
  groups,
  onEsc,
  onAlter,
  onDelete
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Group Name</th>
          <th className="py-2.5 px-3">Accounting Nature</th>
          <th className="py-2.5 px-3">Affects Gross Profit</th>
          <th className="py-2.5 px-2 text-right">Actions</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={groups}
        getKey={(g) => g.id}
        getText={(g) => g.name}
        onEnter={onAlter}
        onEsc={onEsc}
        renderItem={(g, idx, isSelected) => (
          <tr
            key={g.id}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
            }`}
          >
            <td className="py-2 px-3 text-white flex items-center gap-1.5">
              {isSelected && <span className="text-[#F7B500] font-bold">▶</span>}
              <span>{g.name}</span>
              {g.isSystem && (
                <span className="ml-2 text-[9px] font-mono uppercase bg-slate-800 text-slate-400 px-1 py-0.2 rounded">
                  System
                </span>
              )}
            </td>
            <td className="py-2 px-3">
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                g.nature === 'Asset' ? 'bg-sky-950 text-sky-300' :
                g.nature === 'Liability' ? 'bg-amber-950 text-amber-300' :
                g.nature === 'Income' ? 'bg-emerald-950 text-emerald-300' :
                'bg-rose-950 text-rose-300'
              }`}>
                {g.nature}
              </span>
            </td>
            <td className="py-2 px-3 text-slate-300 font-mono">
              {g.affectsGrossProfit ? 'Yes (Trading Account)' : 'No (Balance Sheet / Net Profit)'}
            </td>
            <td className="py-2 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onAlter && !g.isSystem && (
                  <button
                    type="button"
                    title="Alter Group"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(g);
                    }}
                    className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && !g.isSystem && (
                  <button
                    type="button"
                    title="Delete Group"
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

interface UnitsTableProps {
  units: Unit[];
  onEsc: () => void;
}

export const MastersUnitsTable: React.FC<UnitsTableProps> = ({ units, onEsc }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
          <th className="py-2.5 px-3">Symbol</th>
          <th className="py-2.5 px-3">Formal Name</th>
          <th className="py-2.5 px-3">Decimal Places</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-[#17304D]"
        items={units}
        getKey={(u) => u.id}
        getText={(u) => u.formalName}
        onEsc={onEsc}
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
            <td className="py-2 px-3 font-semibold text-white">{u.formalName} ({u.name})</td>
            <td className="py-2 px-3 font-mono text-slate-300">{u.decimalPlaces}</td>
          </tr>
        )}
      />
    </table>
  </div>
);
