import React from 'react';
import { StockTreeNode, TreeStockItem } from './StockGroupTreeView';
import { formatPaise } from '../../utils/formatters';
import { ChevronRight, ChevronDown, Folder, Box, Plus, Edit3, Trash2 } from 'lucide-react';

interface GroupRowProps {
  node: StockTreeNode;
  isSelected: boolean;
  isExp: boolean;
  onToggleExpand: (id: string) => void;
  onSelect: () => void;
  onAddSubGroup?: (group: StockTreeNode) => void;
  onAlterGroup?: (group: StockTreeNode) => void;
  onDeleteGroup?: (group: StockTreeNode) => void;
}

export const StockTreeGroupRow: React.FC<GroupRowProps> = ({
  node,
  isSelected,
  isExp,
  onToggleExpand,
  onSelect,
  onAddSubGroup,
  onAlterGroup,
  onDeleteGroup
}) => {
  const indent = node.level * 20;

  return (
    <div
      onClick={onSelect}
      className={`grid grid-cols-12 py-2 px-3 items-center text-xs cursor-pointer transition ${
        isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
      }`}
    >
      <div className="col-span-5 flex items-center gap-1.5" style={{ paddingLeft: `${indent}px` }}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(node.id);
          }}
          className="p-0.5 hover:text-amber-300 text-slate-400"
        >
          {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        <Folder className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="font-bold text-white tracking-wide">{node.name}</span>
        <span className="ml-2 px-1.5 py-0.2 rounded text-xs font-mono bg-[#16385F] text-amber-300 border border-[#2C4F76]">
          {node.totalItemCount} item{node.totalItemCount === 1 ? '' : 's'}
        </span>
      </div>

      <div className="col-span-2 text-slate-400 font-mono text-xs">
        {node.children.length > 0 ? `${node.children.length} sub-group(s)` : '-'}
      </div>
      <div className="col-span-2 text-right text-slate-400 font-mono">-</div>
      <div className="col-span-2 text-right font-mono text-amber-300 font-semibold">
        {node.totalItemCount} total
      </div>

      <div className="col-span-1 flex items-center justify-end space-x-1">
        {onAddSubGroup && (
          <button
            type="button"
            title="Add Sub-Group"
            onClick={(e) => {
              e.stopPropagation();
              onAddSubGroup(node);
            }}
            className="p-1 hover:text-emerald-300 text-slate-400 hover:bg-slate-700 rounded"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
        {onAlterGroup && (
          <button
            type="button"
            title="Alter Stock Group"
            onClick={(e) => {
              e.stopPropagation();
              onAlterGroup(node);
            }}
            className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        )}
        {onDeleteGroup && (
          <button
            type="button"
            title="Delete Stock Group"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteGroup(node);
            }}
            className="p-1 hover:text-rose-400 text-slate-400 hover:bg-slate-700 rounded"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

interface ItemRowProps {
  item: TreeStockItem;
  level: number;
  isSelected: boolean;
  onSelect: () => void;
  onAlterItem?: (item: TreeStockItem) => void;
  onDeleteItem?: (item: TreeStockItem) => void;
}

export const StockTreeItemRow: React.FC<ItemRowProps> = ({
  item,
  level,
  isSelected,
  onSelect,
  onAlterItem,
  onDeleteItem
}) => {
  const indent = level * 20 + 20;

  return (
    <div
      onClick={onSelect}
      className={`grid grid-cols-12 py-1.5 px-3 items-center text-xs cursor-pointer transition ${
        isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
      }`}
    >
      <div className="col-span-5 flex items-center gap-1.5" style={{ paddingLeft: `${indent}px` }}>
        <Box className="w-3.5 h-3.5 text-sky-400 shrink-0 ml-1" />
        <span className="text-slate-100 font-medium">{item.name}</span>
      </div>
      <div className="col-span-2 font-mono text-xs text-amber-300/80">
        {item.hsnCode || item.alias || '-'}
      </div>
      <div className="col-span-2 text-right font-mono font-semibold text-white">
        {item.sellingRatePaise > 0 ? formatPaise(item.sellingRatePaise) : '-'}
      </div>
      <div className="col-span-2 text-right font-mono font-bold text-sky-300">
        {item.currentQty} {item.unitSymbol || 'Pcs'}
      </div>
      <div className="col-span-1 flex items-center justify-end space-x-1">
        {onAlterItem && (
          <button
            type="button"
            title="Alter Item"
            onClick={(e) => {
              e.stopPropagation();
              onAlterItem(item);
            }}
            className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        )}
        {onDeleteItem && (
          <button
            type="button"
            title="Delete Item"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteItem(item);
            }}
            className="p-1 hover:text-rose-400 text-slate-400 hover:bg-slate-700 rounded"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
