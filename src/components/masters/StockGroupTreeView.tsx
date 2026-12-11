import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getLekhaDb } from '../../services/storage';
import { StockTreeGroupRow, StockTreeItemRow } from './StockTreeRows';
import { AlertCircle } from 'lucide-react';
import { KeyboardList } from '../common/KeyboardList';
import { buildExpandedRecord, useReportExpansion } from '../../hooks/useReportExpansion';
import { useReportEvents } from '../../hooks/useTabState';
import { useShortcut } from '../../shortcuts/useShortcut';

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
  const [isDetailed, setIsDetailed] = useState(false);
  const { expandedKeys, setExpandedKeys, toggleKey: toggleExpand } = useReportExpansion(
    undefined,
    'stockGroupTree',
    isDetailed
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useShortcut({ scope: 'report', handlers: { toggle_report_detailed: () => setIsDetailed((d) => !d) } });
  useReportEvents({ onToggleDetailed: () => setIsDetailed((d) => !d) });

  const fetchTree = async () => {
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db) return;
      const res = await db.query('stockGroup:getTree');
      setData(res);

      // Auto-expand all top-level groups initially
      const initExp = new Set<string>();
      for (const node of res?.tree || []) {
        initExp.add(node.id);
      }
      setExpandedKeys(initExp);
      setSelectedIdx(0);
    } catch (err: any) {
      setError(err?.message || 'Failed to load stock group tree.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTree();
  }, []);

  const expanded = useMemo(
    () => buildExpandedRecord(isDetailed, expandedKeys, data?.tree || []),
    [isDetailed, expandedKeys, data]
  );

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

  if (loading) {
    return <div className="p-8 text-center text-xs font-mono text-fg-muted">Loading Stock Tree...</div>;
  }

  return (
    <div className="p-2 select-none">
      {error && (
        <div className="mb-3 p-2 bg-app border border-danger rounded text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-danger shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Guide Banner */}
      <div className="flex items-center justify-between bg-surface px-3 py-1.5 rounded mb-3 text-xs font-mono text-fg-muted border border-line">
        <div className="flex items-center space-x-3">
          <span>Keyboard:</span>
          <span><kbd className="bg-surface text-accent px-1 rounded">▲</kbd> <kbd className="bg-surface text-accent px-1 rounded">▼</kbd> Navigate</span>
          <span><kbd className="bg-surface text-accent px-1 rounded">►</kbd> Expand</span>
          <span><kbd className="bg-surface text-accent px-1 rounded">◄</kbd> Collapse</span>
          <span><kbd className="bg-surface text-accent px-1 rounded">Enter</kbd> Open / Alter</span>
        </div>
        <div>
          Total Groups: <strong className="text-fg">{data?.totalGroups || 0}</strong> • Total Items: <strong className="text-accent">{data?.totalItems || 0}</strong>
        </div>
      </div>

      {/* Table Tree Header */}
      <div className="grid grid-cols-12 bg-surface py-2 px-3 text-xs font-mono uppercase text-fg-muted border-b border-line rounded-t font-semibold">
        <div className="col-span-5">Stock Group / Item Name</div>
        <div className="col-span-2">HSN / SKU</div>
        <div className="col-span-2 text-right">Standard Sell Price</div>
        <div className="col-span-2 text-right">Stock Qty</div>
        <div className="col-span-1 text-right">Actions</div>
      </div>

      {/* Tree Rows */}
      <KeyboardList
        as="div"
        className="divide-y divide-line bg-app rounded-b border border-t-0 border-line"
        items={visibleRows}
        selectedIndex={selectedIdx}
        onSelectIndex={setSelectedIdx}
        getKey={(row) => (row.type === 'group' ? `grp_${row.data.id}` : `itm_${row.data.id}`)}
        getText={(row) => row.data.name}
        onEnter={(row) => {
          if (row.type === 'group') toggleExpand(row.data.id);
          else onAlterItem?.(row.data);
        }}
        onSpace={(row) => {
          if (row.type === 'group') toggleExpand(row.data.id);
        }}
        onArrowRight={(row, idx) => {
          if (row.type !== 'group') return;
          if (!expanded[row.data.id]) toggleExpand(row.data.id);
          else if (idx + 1 < visibleRows.length) setSelectedIdx(idx + 1);
        }}
        onArrowLeft={(row) => {
          if (row.type === 'group') {
            if (expanded[row.data.id]) {
              toggleExpand(row.data.id);
            } else if (row.data.parentGroupId) {
              const pIdx = visibleRows.findIndex((r) => r.type === 'group' && r.data.id === row.data.parentGroupId);
              if (pIdx !== -1) setSelectedIdx(pIdx);
            }
          } else if (row.type === 'item' && row.parentGroupId) {
            const pIdx = visibleRows.findIndex((r) => r.type === 'group' && r.data.id === row.parentGroupId);
            if (pIdx !== -1) setSelectedIdx(pIdx);
          }
        }}
        emptyMessage="No stock groups or items found. Press + New Stock Group to create one."
        renderItem={(row, idx, isSelected) => (
          <div key={row.type === 'group' ? `grp_${row.data.id}` : `itm_${row.data.id}`}>
            {row.type === 'group' ? (
              <StockTreeGroupRow
                node={row.data}
                isSelected={isSelected}
                isExp={!!expanded[row.data.id]}
                onToggleExpand={toggleExpand}
                onSelect={() => setSelectedIdx(idx)}
                onAddSubGroup={onAddSubGroup}
                onAlterGroup={onAlterGroup}
                onDeleteGroup={onDeleteGroup}
              />
            ) : (
              <StockTreeItemRow
                item={row.data}
                level={row.level}
                isSelected={isSelected}
                onSelect={() => setSelectedIdx(idx)}
                onAlterItem={onAlterItem}
                onDeleteItem={onDeleteItem}
              />
            )}
          </div>
        )}
      />
    </div>
  );
};
