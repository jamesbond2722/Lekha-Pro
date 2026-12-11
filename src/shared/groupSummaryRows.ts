import type { GroupSummaryLedgerItem, GroupSummaryNode } from '../../electron/db/queries/groupSummaryTreeQuery';

export type { GroupSummaryLedgerItem, GroupSummaryNode };

export type VisibleGroupTreeRow =
  | {
      kind: 'group';
      key: string;
      node: GroupSummaryNode;
      depth: number;
      hasChildren: boolean;
      isExpanded: boolean;
      parentKey: string | null;
    }
  | {
      kind: 'ledger';
      key: string;
      ledger: GroupSummaryLedgerItem;
      parentGroup: GroupSummaryNode;
      depth: number;
      parentKey: string;
    };

export function flattenGroupSummaryTree(
  tree: GroupSummaryNode[],
  expanded: Record<string, boolean>
): VisibleGroupTreeRow[] {
  const out: VisibleGroupTreeRow[] = [];

  const walk = (nodes: GroupSummaryNode[], depth: number, parentKey: string | null) => {
    for (const node of nodes) {
      const childGroups = node.children || [];
      const childLedgers = node.ledgers || [];
      const hasChildren = childGroups.length > 0 || childLedgers.length > 0;
      const isExpanded = Boolean(expanded[node.id]);
      const rowKey = `grp:${node.id}`;

      out.push({
        kind: 'group',
        key: rowKey,
        node,
        depth,
        hasChildren,
        isExpanded,
        parentKey
      });

      if (hasChildren && isExpanded) {
        walk(childGroups, depth + 1, rowKey);
        for (const ledger of childLedgers) {
          out.push({
            kind: 'ledger',
            key: `ldg:${node.id}:${ledger.id}`,
            ledger,
            parentGroup: node,
            depth: depth + 1,
            parentKey: rowKey
          });
        }
      }
    }
  };

  walk(tree, 0, null);
  return out;
}
