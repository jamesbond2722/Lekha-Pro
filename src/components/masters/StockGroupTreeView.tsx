import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getLekhaDb } from '../../services/storage';
import { formatPaise } from '../../utils/formatters';
import { StockTreeGroupRow, StockTreeItemRow } from './StockTreeRows';
import { 
  Folder, 
  Box, 
  Plus, 
  Edit3, 
  Trash2, 
  AlertCircle 
} from 'lucide-react';

export interface TreeStockItem {
  id: string;
  name: string;
  alias?: string | null;
  hsnCode?: string;
  unitSymbol?: string;
  currentQtyMilli: number;
  currentQty: number;
  sellingRatePaise: number;
}

export interface StockTreeNode {
  id: string;
  name: string;
  parentGroupId: string | null;
  level: number;
  itemCount: number;
  totalItemCount: number;
  items: TreeStockItem[];
  children: StockTreeNode[];
}

export interface StockTreeData {
  tree: StockTreeNode[];
  ungroupedItems: TreeStockItem[];
  totalGroups: number;
  totalItems: number;
}

interface StockGroupTreeViewProps {
  onAlterGroup?: (group: { id: string; name: string; parentGroupId?: string | null }) => void;
  onAddSubGroup?: (parentGroup: { id: string; name: string }) => void;
  onDeleteGroup?: (group: { id: string; name: string }) => void;
  onAlterItem?: (item: TreeStockItem) => void;
  onDeleteItem?: (item: TreeStockItem) => void;
}

type VisibleRow = 
  | { type: 'group'; data: StockTreeNode }
  | { type: 'item'; data: TreeStockItem; parentGroupId: string | null; level: number };

export const StockGroupTreeView: React.FC<StockGroupTreeViewProps> = ({
  onAlterGroup,
  onAddSubGroup,
  onDeleteGroup,
  onAlterItem,
  onDeleteItem
}) => {
  const [data, setData] = useState<StockTreeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchTree = async () => {
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db) return;
      const res = await db.query('stockGroup:getTree');
      setData(res);

      // Auto-expand all top-level groups initially
      const initExp: Record<string, boolean> = {};
      for (const node of res?.tree || []) {
        initExp[node.id] = true;
      }
      setExpanded(initExp);

      if (res?.tree?.length > 0) {
        setSelectedKey(`grp_${res.tree[0].id}`);
      } else if (res?.ungroupedItems?.length > 0) {
        setSelectedKey(`itm_${res.ungroupedItems[0].id}`);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock group tree.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTree();
  }, []);

  // Compute flattened list of visible rows for linear keyboard navigation
  const visibleRows = useMemo(() => {
    if (!data) return [];
    const rows: VisibleRow[] = [];

    function traverse(node: StockTreeNode) {
      rows.push({ type: 'group', data: node });
      if (expanded[node.id]) {
        // First sub-groups
        for (const child of node.children) {
          traverse(child);
        }
        // Then direct items
        for (const item of node.items) {
          rows.push({ type: 'item', data: item, parentGroupId: node.id, level: node.level + 1 });
        }
      }
    }

    for (const root of data.tree) {
      traverse(root);
    }

    for (const item of data.ungroupedItems) {
      rows.push({ type: 'item', data: item, parentGroupId: null, level: 0 });
    }

    return rows;
  }, [data, expanded]);

  const toggleExpand = useCallback((groupId: string) => {
    setExpanded((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  }, []);

  // Keyboard navigation: Right expands, Left collapses
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (visibleRows.length === 0) return;

    const currentIndex = visibleRows.findIndex((r) => 
      (r.type === 'group' ? `grp_${r.data.id}` : `itm_${r.data.id}`) === selectedKey
    );
    const activeRow = visibleRows[currentIndex] || visibleRows[0];

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = Math.min(currentIndex + 1, visibleRows.length - 1);
      const nextRow = visibleRows[nextIdx];
      setSelectedKey(nextRow.type === 'group' ? `grp_${nextRow.data.id}` : `itm_${nextRow.data.id}`);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = Math.max(currentIndex - 1, 0);
      const prevRow = visibleRows[prevIdx];
      setSelectedKey(prevRow.type === 'group' ? `grp_${prevRow.data.id}` : `itm_${prevRow.data.id}`);
    } else if (e.key === 'ArrowRight') {
      if (activeRow.type === 'group') {
        e.preventDefault();
        setExpanded((prev) => ({ ...prev, [activeRow.data.id]: true }));
      }
    } else if (e.key === 'ArrowLeft') {
      if (activeRow.type === 'group') {
        e.preventDefault();
        if (expanded[activeRow.data.id]) {
          setExpanded((prev) => ({ ...prev, [activeRow.data.id]: false }));
        } else if (activeRow.data.parentGroupId) {
          setSelectedKey(`grp_${activeRow.data.parentGroupId}`);
        }
      } else if (activeRow.type === 'item' && activeRow.parentGroupId) {
        e.preventDefault();
        setSelectedKey(`grp_${activeRow.parentGroupId}`);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeRow.type === 'group') {
        toggleExpand(activeRow.data.id);
      } else if (onAlterItem) {
        onAlterItem(activeRow.data);
      }
    }
  }, [visibleRows, selectedKey, expanded, toggleExpand, onAlterItem]);

  if (loading) {
    return <div className="p-8 text-center text-xs font-mono text-slate-400">Loading Stock Tree...</div>;
  }

  return (
    <div 
      className="outline-none focus:ring-1 focus:ring-amber-400/50 p-2 select-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      {error && (
        <div className="mb-3 p-2 bg-red-950/70 border border-red-500 rounded text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Guide Banner */}
      <div className="flex items-center justify-between bg-[#152E4D] px-3 py-1.5 rounded mb-3 text-xs font-mono text-slate-300 border border-[#23456C]">
        <div className="flex items-center space-x-3">
          <span>Keyboard:</span>
          <span><kbd className="bg-slate-800 text-amber-300 px-1 rounded">▲</kbd> <kbd className="bg-slate-800 text-amber-300 px-1 rounded">▼</kbd> Navigate</span>
          <span><kbd className="bg-slate-800 text-amber-300 px-1 rounded">►</kbd> Expand</span>
          <span><kbd className="bg-slate-800 text-amber-300 px-1 rounded">◄</kbd> Collapse</span>
          <span><kbd className="bg-slate-800 text-amber-300 px-1 rounded">Enter</kbd> Open / Alter</span>
        </div>
        <div>
          Total Groups: <strong className="text-white">{data?.totalGroups || 0}</strong> • Total Items: <strong className="text-amber-300">{data?.totalItems || 0}</strong>
        </div>
      </div>

      {/* Table Tree Header */}
      <div className="grid grid-cols-12 bg-[#183556] py-2 px-3 text-xs font-mono uppercase text-slate-300 border-b border-[#23456C] rounded-t font-semibold">
        <div className="col-span-5">Stock Group / Item Name</div>
        <div className="col-span-2">HSN / SKU</div>
        <div className="col-span-2 text-right">Standard Sell Price</div>
        <div className="col-span-2 text-right">Stock Qty</div>
        <div className="col-span-1 text-right">Actions</div>
      </div>

      {/* Tree Rows */}
      <div className="divide-y divide-[#17304D] bg-[#0E2034] rounded-b border border-t-0 border-[#23456C]">
        {visibleRows.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No stock groups or items found. Press + New Stock Group to create one.
          </div>
        ) : (
          visibleRows.map((row) =>
            row.type === 'group' ? (
              <StockTreeGroupRow
                key={`grp_${row.data.id}`}
                node={row.data}
                isSelected={selectedKey === `grp_${row.data.id}`}
                isExp={!!expanded[row.data.id]}
                onToggleExpand={toggleExpand}
                onSelect={() => setSelectedKey(`grp_${row.data.id}`)}
                onAddSubGroup={onAddSubGroup}
                onAlterGroup={onAlterGroup}
                onDeleteGroup={onDeleteGroup}
              />
            ) : (
              <StockTreeItemRow
                key={`itm_${row.data.id}`}
                item={row.data}
                level={row.level}
                isSelected={selectedKey === `itm_${row.data.id}`}
                onSelect={() => setSelectedKey(`itm_${row.data.id}`)}
                onAlterItem={onAlterItem}
                onDeleteItem={onDeleteItem}
              />
            )
          )
        )}
      </div>
    </div>
  );
};
