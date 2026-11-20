import React, { useState, useEffect } from 'react';
import { formatPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { ChevronRight, ChevronDown, Folder, Plus, Trash2, Edit3, AlertCircle } from 'lucide-react';

export interface GroupSummaryNode {
  id: string;
  name: string;
  parentGroupId: string | null;
  nature: string;
  affectsGrossProfit: boolean;
  isSystem: boolean;
  fsLineCode: string | null;
  ledgerCount: number;
  closingDebitPaise: number;
  closingCreditPaise: number;
  netBalancePaise: number;
  balanceType: 'Dr' | 'Cr';
  children: GroupSummaryNode[];
}

interface GroupSummaryViewProps {
  onAlterGroup?: (group: GroupSummaryNode) => void;
  onAddSubGroup?: (parentGroup: GroupSummaryNode) => void;
  onDeleteGroup?: (group: GroupSummaryNode) => void;
}

export const GroupSummaryView: React.FC<GroupSummaryViewProps> = ({
  onAlterGroup,
  onAddSubGroup,
  onDeleteGroup
}) => {
  const [tree, setTree] = useState<GroupSummaryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchTree = async () => {
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db) return;
      const data = await db.query('group:getSummaryTree');
      setTree(data || []);

      // Auto-expand top primary groups initially
      const initExp: Record<string, boolean> = {};
      for (const node of data || []) {
        if (node.children?.length > 0) initExp[node.id] = true;
      }
      setExpanded(initExp);
      if (data && data.length > 0) setSelectedId(data[0].id);
    } catch (err: any) {
      setError(err?.message || 'Failed to load group summary tree.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTree();
  }, []);

  const toggleExpand = (id: string) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const renderNode = (node: GroupSummaryNode, depth: number = 0) => {
    const isExp = !!expanded[node.id];
    const hasChildren = node.children && node.children.length > 0;
    const isSelected = selectedId === node.id;

    return (
      <React.Fragment key={node.id}>
        <tr
          onClick={() => setSelectedId(node.id)}
          className={`cursor-pointer transition select-none ${
            isSelected
              ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white'
              : 'hover:bg-[#142C48] text-slate-200'
          }`}
        >
          <td className="py-2 px-3 flex items-center">
            <span style={{ width: `${depth * 20}px` }} className="shrink-0" />
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(node.id);
                }}
                className="p-1 hover:text-amber-400 text-slate-400 mr-1.5 focus:outline-none"
              >
                {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span className="w-5 mr-1.5 inline-block text-slate-600 text-center">•</span>
            )}
            <Folder className={`w-3.5 h-3.5 mr-1.5 shrink-0 ${node.isSystem ? 'text-amber-400' : 'text-sky-400'}`} />
            <span className="font-sans font-medium text-white">{node.name}</span>
            {node.isSystem && (
              <span className="ml-2 text-[9px] font-mono uppercase bg-slate-800 text-slate-400 px-1 py-0.2 rounded">
                System
              </span>
            )}
          </td>

          <td className="py-2 px-2">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
              node.nature === 'Asset' ? 'bg-sky-950 text-sky-300' :
              node.nature === 'Liability' ? 'bg-amber-950 text-amber-300' :
              node.nature === 'Income' ? 'bg-emerald-950 text-emerald-300' :
              'bg-rose-950 text-rose-300'
            }`}>
              {node.nature}
            </span>
          </td>

          <td className="py-2 px-2 font-mono text-[11px] text-slate-400">
            {node.fsLineCode || '—'}
          </td>

          <td className="py-2 px-2 text-center font-mono text-slate-300">
            {node.ledgerCount}
          </td>

          <td className="py-2 px-3 text-right font-mono font-bold text-white">
            {node.netBalancePaise > 0 ? (
              <span>
                {formatPaise(node.netBalancePaise)} <span className="text-amber-300 text-[10px]">{node.balanceType}</span>
              </span>
            ) : (
              <span className="text-slate-500">-</span>
            )}
          </td>

          <td className="py-2 px-2 text-right">
            <div className="flex items-center justify-end space-x-1">
              {onAddSubGroup && (
                <button
                  type="button"
                  title="Add Sub-group"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddSubGroup(node);
                  }}
                  className="p-1 hover:text-white text-slate-400 hover:bg-slate-700 rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
              {onAlterGroup && !node.isSystem && (
                <button
                  type="button"
                  title="Alter Group"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAlterGroup(node);
                  }}
                  className="p-1 hover:text-amber-300 text-slate-400 hover:bg-slate-700 rounded"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
              {onDeleteGroup && !node.isSystem && (
                <button
                  type="button"
                  title="Delete Group"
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
          </td>
        </tr>

        {isExp && hasChildren && node.children.map(child => renderNode(child, depth + 1))}
      </React.Fragment>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden text-xs">
      {error && (
        <div className="p-2.5 m-3 bg-red-950/80 border border-red-500 text-red-200 rounded flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase sticky top-0 z-10">
            <tr>
              <th className="py-2.5 px-3">Account Group Hierarchy</th>
              <th className="py-2.5 px-2">Nature</th>
              <th className="py-2.5 px-2">Statement Line</th>
              <th className="py-2.5 px-2 text-center">Ledgers</th>
              <th className="py-2.5 px-3 text-right">Net Closing Balance</th>
              <th className="py-2.5 px-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#17304D]">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  Loading Group Summary tree...
                </td>
              </tr>
            ) : tree.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  No groups found.
                </td>
              </tr>
            ) : (
              tree.map(node => renderNode(node, 0))
            )}
          </tbody>
        </table>
      </div>

      <div className="p-2.5 bg-[#0B1A2C] border-t border-[#1C3E60] flex items-center justify-between text-[11px] text-slate-400 font-mono">
        <div>
          <span>Tip: Click arrow to expand/collapse groups. System groups cannot be deleted or renamed.</span>
        </div>
        <button
          onClick={fetchTree}
          className="text-amber-400 hover:text-amber-300 font-semibold"
        >
          ↻ Refresh Tree
        </button>
      </div>
    </div>
  );
};
