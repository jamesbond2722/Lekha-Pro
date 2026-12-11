import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { formatPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { ChevronRight, ChevronDown, Folder, FileText, Plus, Trash2, Edit3, FolderInput, AlertCircle } from 'lucide-react';
import { KeyboardList } from '../common/KeyboardList';
import { useApp } from '../../context/AppContext';
import {
  flattenGroupSummaryTree,
  type GroupSummaryNode,
  type VisibleGroupTreeRow
} from '../../shared/groupSummaryRows';
import { MoveGroupParentModal } from './MoveGroupParentModal';
import { buildExpandedRecord, useReportExpansion } from '../../hooks/useReportExpansion';
import { useReportEvents } from '../../hooks/useTabState';
import { useShortcut } from '../../shortcuts/useShortcut';

export type { GroupSummaryNode };

interface GroupSummaryViewProps {
  onAlterGroup?: (group: GroupSummaryNode) => void;
  onAddSubGroup?: (parentGroup: GroupSummaryNode) => void;
  onNewPrimaryGroup?: () => void;
  onDeleteGroup?: (group: GroupSummaryNode) => void;
  onOpenLedger?: (ledger: { id: string; name: string }) => void;
}

export const GroupSummaryView: React.FC<GroupSummaryViewProps> = ({
  onAlterGroup,
  onAddSubGroup,
  onNewPrimaryGroup,
  onDeleteGroup,
  onOpenLedger
}) => {
  const { groups } = useApp();
  const [tree, setTree] = useState<GroupSummaryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDetailed, setIsDetailed] = useState(false);
  const { expandedKeys, setExpandedKeys, toggleKey: toggleExpand } = useReportExpansion(
    undefined,
    'groupSummary',
    isDetailed
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [movingGroup, setMovingGroup] = useState<GroupSummaryNode | null>(null);
  const [error, setError] = useState<string | null>(null);

  useShortcut({ scope: 'report', handlers: { toggle_report_detailed: () => setIsDetailed((d) => !d) } });
  useReportEvents({ onToggleDetailed: () => setIsDetailed((d) => !d) });

  const fetchTree = useCallback(async () => {
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db?.query) return;
      const data = await db.query('group:getSummaryTree');
      const rows = Array.isArray(data) ? data : [];
      setTree(rows);
      setExpandedKeys((prev) => {
        if (prev.size > 0) return prev;
        const init = new Set<string>();
        for (const node of rows) {
          if (node.children?.length > 0 || node.ledgers?.length > 0) init.add(node.id);
        }
        return init;
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to load group summary tree.');
    } finally {
      setLoading(false);
    }
  }, [setExpandedKeys]);

  useEffect(() => {
    fetchTree();
  }, [fetchTree, groups]);

  const expanded = useMemo(
    () => buildExpandedRecord(isDetailed, expandedKeys, tree),
    [isDetailed, expandedKeys, tree]
  );

  const visibleRows = useMemo<VisibleGroupTreeRow[]>(() => flattenGroupSummaryTree(tree, expanded), [tree, expanded]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden text-xs">
      {error && (
        <div className="p-2.5 m-3 bg-app border border-danger text-danger rounded flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-danger shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-auto min-h-0 flex-1 scroll-pt-10">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface border-b border-line text-xs font-mono text-fg-muted uppercase sticky top-0 z-10">
            <tr>
              <th className="py-2.5 px-3">Account Group &amp; Ledger Hierarchy</th>
              <th className="py-2.5 px-2">Nature</th>
              <th className="py-2.5 px-2">Statement Line</th>
              <th className="py-2.5 px-2 text-center">Ledgers</th>
              <th className="py-2.5 px-3 text-right">Net Closing Balance</th>
              <th className="py-2.5 px-2 text-right">Actions</th>
            </tr>
          </thead>
          <KeyboardList
            as="tbody"
            className="divide-y divide-line"
            items={loading ? [] : visibleRows}
            selectedIndex={selectedIdx}
            onSelectIndex={setSelectedIdx}
            getKey={(row) => row.key}
            getText={(row) => (row.kind === 'group' ? row.node.name : row.ledger.name)}
            onEnter={(row) => {
              if (row.kind === 'ledger') onOpenLedger?.(row.ledger);
              else if (row.hasChildren) toggleExpand(row.node.id);
              else onAlterGroup?.(row.node);
            }}
            onSpace={(row) => {
              if (row.kind === 'group' && row.hasChildren) toggleExpand(row.node.id);
            }}
            onArrowRight={(row, idx) => {
              if (row.kind !== 'group' || !row.hasChildren) return;
              if (!row.isExpanded) toggleExpand(row.node.id);
              else if (idx + 1 < visibleRows.length) setSelectedIdx(idx + 1);
            }}
            onArrowLeft={(row) => {
              if (row.kind === 'group' && row.hasChildren && row.isExpanded) {
                toggleExpand(row.node.id);
              } else if (row.parentKey) {
                const pIdx = visibleRows.findIndex((r) => r.key === row.parentKey);
                if (pIdx !== -1) setSelectedIdx(pIdx);
              }
            }}
            emptyMessage={loading ? 'Loading Group Summary tree...' : 'No groups found.'}
            renderItem={(row, _idx, isSelected) => {
              if (row.kind === 'ledger') {
                return (
                  <tr
                    key={row.key}
                    onClick={() => onOpenLedger?.(row.ledger)}
                    className={`cursor-pointer transition select-none ${
                      isSelected ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold text-fg' : 'hover:bg-surface text-fg-secondary'
                    }`}
                  >
                    <td className="py-1.5 px-3 flex items-center">
                      <span style={{ width: `${row.depth * 20}px` }} className="shrink-0" />
                      {isSelected && <span className="text-accent font-bold mr-1">▶</span>}
                      <span className="w-5 mr-1.5 inline-block" />
                      <FileText className="w-3 h-3 mr-1.5 shrink-0 text-fg-muted" />
                      <span>{row.ledger.name}</span>
                    </td>
                    <td className="py-1.5 px-2 text-fg-muted">Ledger</td>
                    <td className="py-1.5 px-2 text-fg-muted">—</td>
                    <td className="py-1.5 px-2 text-center text-fg-muted">—</td>
                    <td className="py-1.5 px-3 text-right font-mono text-fg">
                      {row.ledger.netBalancePaise > 0 ? (
                        <span>
                          {formatPaise(row.ledger.netBalancePaise)}{' '}
                          <span className="text-accent text-xs">{row.ledger.balanceType}</span>
                        </span>
                      ) : (
                        <span className="text-fg-muted">-</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono text-[11px] text-accent">
                      {onOpenLedger ? 'Enter →' : ''}
                    </td>
                  </tr>
                );
              }

              const { node, depth, hasChildren, isExpanded } = row;
              return (
                <tr
                  key={row.key}
                  onClick={() => hasChildren && toggleExpand(node.id)}
                  className={`cursor-pointer transition select-none ${
                    isSelected
                      ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold text-fg'
                      : 'hover:bg-surface text-fg'
                  }`}
                >
                  <td className="py-2 px-3 flex items-center">
                    <span style={{ width: `${depth * 20}px` }} className="shrink-0" />
                    {isSelected && <span className="text-accent font-bold mr-1">▶</span>}
                    {hasChildren ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(node.id);
                        }}
                        className="p-1 hover:text-accent text-fg-muted mr-1.5 focus:outline-none"
                      >
                        {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      </button>
                    ) : (
                      <span className="w-5 mr-1.5 inline-block text-fg-muted text-center">•</span>
                    )}
                    <Folder className="w-3.5 h-3.5 mr-1.5 shrink-0 text-accent" />
                    <span className="font-sans font-medium text-fg">{node.name}</span>
                    {node.isSystem && (
                      <span className="ml-2 text-[9px] font-mono uppercase bg-surface text-fg-muted px-1 py-0.2 rounded">
                        Built-in
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-xs font-mono font-bold uppercase ${
                        node.nature === 'Income' ? 'bg-app text-success' : node.nature === 'Expense' ? 'bg-app text-danger' : 'bg-app text-accent'
                      }`}
                    >
                      {node.nature}
                    </span>
                  </td>
                  <td className="py-2 px-2 font-mono text-xs text-fg-muted">{node.fsLineCode || '—'}</td>
                  <td className="py-2 px-2 text-center font-mono text-fg-muted">{node.ledgerCount}</td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-fg">
                    {node.netBalancePaise > 0 ? (
                      <span>
                        {formatPaise(node.netBalancePaise)} <span className="text-accent text-xs">{node.balanceType}</span>
                      </span>
                    ) : (
                      <span className="text-fg-muted">-</span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-right">
                    <div className="flex items-center justify-end space-x-1">
                      {onAddSubGroup && (
                        <button type="button" title="Add Sub-group" aria-label={`Add Sub-group under ${node.name}`}
                          onClick={(e) => { e.stopPropagation(); onAddSubGroup(node); }}
                          className="p-1 hover:text-fg text-fg-muted hover:bg-surface rounded">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button type="button" title="Move Parent Group" aria-label={`Move Parent for ${node.name}`}
                        onClick={(e) => { e.stopPropagation(); setMovingGroup(node); }}
                        className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded">
                        <FolderInput className="w-3.5 h-3.5" />
                      </button>
                      {onAlterGroup && (
                        <button type="button" title="Alter Group" aria-label={`Alter Group ${node.name}`}
                          onClick={(e) => { e.stopPropagation(); onAlterGroup(node); }}
                          className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDeleteGroup && !node.isSystem && (
                        <button type="button" title="Delete Group" aria-label={`Delete Group ${node.name}`}
                          onClick={(e) => { e.stopPropagation(); onDeleteGroup(node); }}
                          className="p-1 hover:text-danger text-fg-muted hover:bg-surface rounded">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            }}
          />
        </table>
      </div>

      <div className="p-2.5 bg-app border-t border-line flex items-center justify-between text-xs text-fg-muted font-mono">
        <span>Tip: ↑ ↓ Navigate • → Expand Group • ← Collapse • Enter Open Ledger / Toggle.</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsDetailed((d) => !d)}
            className="text-accent hover:underline font-semibold"
          >
            {isDetailed ? 'Summarized' : 'Detailed'}
          </button>
          {onNewPrimaryGroup && (
            <button type="button" onClick={onNewPrimaryGroup} className="text-accent hover:underline font-semibold">
              + New Primary Group
            </button>
          )}
          <button type="button" onClick={fetchTree} className="text-accent hover:text-accent font-semibold">
            ↻ Refresh Tree
          </button>
        </div>
      </div>

      {movingGroup && (
        <MoveGroupParentModal
          group={movingGroup}
          onClose={() => setMovingGroup(null)}
          onMoved={() => {
            setMovingGroup(null);
            fetchTree();
          }}
        />
      )}
    </div>
  );
};
