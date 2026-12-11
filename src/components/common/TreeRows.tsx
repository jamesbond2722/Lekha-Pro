import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';

export interface TreeRowNode {
  id: string;
  label: string;
  subLabel?: string;
  amountPaise?: number;
  side?: 'Dr' | 'Cr';
  secondaryAmountPaise?: number;
  isTotal?: boolean;
  children?: TreeRowNode[];
  meta?: Record<string, unknown>;
}

export interface TreeRowsProps {
  nodes: TreeRowNode[];
  expandedIds: Set<string>;
  onToggleExpand: (id: string) => void;
  onSelectNode?: (node: TreeRowNode) => void;
  selectedId?: string | null;
  showSecondaryColumn?: boolean;
}

export const TreeRows: React.FC<TreeRowsProps> = ({
  nodes,
  expandedIds,
  onToggleExpand,
  onSelectNode,
  selectedId,
  showSecondaryColumn = false
}) => {
  const renderNode = (node: TreeRowNode, depth: number): React.ReactNode => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = hasChildren && expandedIds.has(node.id);
    const isSelected = selectedId === node.id;

    return (
      <React.Fragment key={node.id}>
        <tr
          data-tree-row-id={node.id}
          onClick={() => (hasChildren ? onToggleExpand(node.id) : onSelectNode?.(node))}
          onDoubleClick={() => onSelectNode?.(node)}
          className={`lp-table-row border-b border-line cursor-pointer transition ${
            node.isTotal
              ? 'font-bold bg-surface-alt border-t-2 border-t-line-strong text-fg'
              : isSelected
                ? 'bg-row-selected text-fg font-semibold'
                : 'hover:bg-row-hover text-fg'
          }`}
        >
          <td className="py-1.5 px-3 text-base">
            <div
              className="flex items-center gap-1.5"
              style={{ paddingLeft: `${depth * 20}px` }}
            >
              {depth > 0 && (
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-4 border-l border-b border-line-strong -ml-3 mr-0.5 rounded-bl-sm shrink-0"
                />
              )}
              {hasChildren ? (
                <button
                  type="button"
                  aria-label={isExpanded ? `Collapse ${node.label}` : `Expand ${node.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleExpand(node.id);
                  }}
                  className="p-0.5 rounded hover:bg-surface text-fg-muted hover:text-fg shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              ) : (
                <span className="w-5 shrink-0" aria-hidden="true" />
              )}
              <span className={hasChildren || node.isTotal ? 'font-semibold' : 'font-normal'}>
                {node.label}
              </span>
              {node.subLabel && (
                <span className="text-xs text-fg-muted ml-1">({node.subLabel})</span>
              )}
            </div>
          </td>

          {showSecondaryColumn && (
            <td className="py-1.5 px-3 text-right text-base tabular-nums text-fg-secondary whitespace-nowrap">
              {typeof node.secondaryAmountPaise === 'number'
                ? formatPaise(Math.abs(node.secondaryAmountPaise))
                : ''}
            </td>
          )}

          <td
            className={`py-1.5 px-3 text-right text-base tabular-nums whitespace-nowrap ${
              node.side === 'Dr' ? 'text-debit' : node.side === 'Cr' ? 'text-credit' : 'text-fg'
            }`}
          >
            {typeof node.amountPaise === 'number' ? (
              <>
                <span>{formatPaise(Math.abs(node.amountPaise))}</span>
                {node.side && <span className="lp-drcr">{node.side}</span>}
              </>
            ) : (
              ''
            )}
          </td>
        </tr>
        {isExpanded && node.children!.map((child) => renderNode(child, depth + 1))}
      </React.Fragment>
    );
  };

  return <>{nodes.map((node) => renderNode(node, 0))}</>;
};
