import type { ReportGroupMeta, ReportLedgerBreakdownItem } from '../../electron/engine/reports/types';

export interface StatementSubGroupNode {
  key: string;
  name: string;
  parentKey: string | null;
  amountPaise: number;
  children: StatementSubGroupNode[];
  ledgers: ReportLedgerBreakdownItem[];
}

export interface StatementBucketTree {
  subGroups: StatementSubGroupNode[];
  directLedgers: ReportLedgerBreakdownItem[];
}

/**
 * Organizes a list of ledgers inside one Financial Statement line or T-Format bucket
 * into nested Account Group -> Sub-Group -> Ledger nodes, stopping cleanly before broad
 * outer parent groups (or unwrapping a redundant outer root matching `unwrapRootName`).
 */
export function buildBucketSubGroupTree(params: {
  ledgers: ReportLedgerBreakdownItem[];
  groups?: ReportGroupMeta[];
  bucketLineCode?: string;
  unwrapRootName?: string;
  stopParentNames?: string[];
}): StatementBucketTree {
  const { ledgers, groups = [], bucketLineCode, unwrapRootName, stopParentNames = [] } = params;
  if (ledgers.length === 0) return { subGroups: [], directLedgers: [] };
  if (groups.length === 0) return { subGroups: [], directLedgers: ledgers };

  const stopSet = new Set(stopParentNames.map((n) => n.trim().toLowerCase()));
  const unwrapNorm = unwrapRootName?.trim().toLowerCase() || '';

  const metaById = new Map<string, ReportGroupMeta>();
  const metaByName = new Map<string, ReportGroupMeta>();
  for (const g of groups) {
    metaById.set(g.id, g);
    metaByName.set(g.name.trim().toLowerCase(), g);
  }

  const nodeMap = new Map<string, StatementSubGroupNode>();
  const directLedgers: ReportLedgerBreakdownItem[] = [];

  const ensureNode = (meta: ReportGroupMeta, visited = new Set<string>()): StatementSubGroupNode => {
    const existing = nodeMap.get(meta.id);
    if (existing) return existing;

    visited.add(meta.id);
    let resolvedParent: string | null = null;
    const isBucketRoot = Boolean(unwrapNorm && meta.name.trim().toLowerCase() === unwrapNorm);
    if (!isBucketRoot && meta.parentGroupId && !visited.has(meta.parentGroupId)) {
      const parentMeta = metaById.get(meta.parentGroupId);
      // Stop climbing above the line boundary, bucket root, or explicit broad ancestor
      // so outer container groups (e.g. Current Assets) don't repeat inside child buckets.
      const crossesLine = Boolean(
        parentMeta &&
          bucketLineCode &&
          parentMeta.fsLineCode &&
          parentMeta.fsLineCode !== bucketLineCode
      );
      const hitsStopParent = Boolean(
        parentMeta && stopSet.has(parentMeta.name.trim().toLowerCase())
      );
      if (parentMeta && !crossesLine && !hitsStopParent) {
        ensureNode(parentMeta, visited);
        resolvedParent = parentMeta.id;
      }
    }

    const node: StatementSubGroupNode = {
      key: meta.id,
      name: meta.name,
      parentKey: resolvedParent,
      amountPaise: 0,
      children: [],
      ledgers: []
    };
    nodeMap.set(meta.id, node);
    return node;
  };

  for (const item of ledgers) {
    const meta =
      (item.groupId ? metaById.get(item.groupId) : undefined) ||
      (item.groupName ? metaByName.get(item.groupName.trim().toLowerCase()) : undefined);

    if (!meta) {
      directLedgers.push(item);
      continue;
    }
    const leafNode = ensureNode(meta);
    leafNode.ledgers.push(item);
  }

  const roots: StatementSubGroupNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.parentKey && nodeMap.has(node.parentKey)) {
      nodeMap.get(node.parentKey)!.children.push(node);
    } else {
      node.parentKey = null;
      roots.push(node);
    }
  }

  const rollUp = (node: StatementSubGroupNode): number => {
    let sum = 0;
    for (const c of node.children) sum += rollUp(c);
    for (const l of node.ledgers) sum += l.amountPaise;
    node.amountPaise = sum;
    return sum;
  };
  for (const r of roots) rollUp(r);

  // If the bucket itself is named e.g. "Sundry Debtors" and the only top node is "Sundry Debtors",
  // unwrap it so child sub-groups and direct ledgers sit cleanly inside the row without repetition.
  if (
    roots.length === 1 &&
    directLedgers.length === 0 &&
    unwrapRootName &&
    roots[0].name.trim().toLowerCase() === unwrapRootName.trim().toLowerCase()
  ) {
    return {
      subGroups: roots[0].children,
      directLedgers: roots[0].ledgers
    };
  }

  // Also if there is only 1 flat group inside a line with no sub-groups and its name matches
  // common single-group buckets, keep subGroups cleanly if > 1 group or has sub-groups;
  // when 1 leaf group has no sub-groups and matches a simple leaf line without sub-groups, show ledgers cleanly if desired:
  if (roots.length === 1 && directLedgers.length === 0 && roots[0].children.length === 0 && unwrapRootName) {
    return { subGroups: [], directLedgers: roots[0].ledgers };
  }

  return { subGroups: roots, directLedgers };
}
