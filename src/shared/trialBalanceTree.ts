import type { TrialBalanceGroupMeta, TrialBalanceItem } from '../types/reportTypes';

export interface TrialBalanceTreeNode {
  key: string;
  groupId?: string;
  groupName: string;
  localName?: string | null;
  parentKey: string | null;
  depth: number;
  openingDrPaise: number;
  openingCrPaise: number;
  debitPaise: number;
  creditPaise: number;
  closingDrPaise: number;
  closingCrPaise: number;
  ledgerCount: number;
  children: TrialBalanceTreeNode[];
  ledgers: TrialBalanceItem[];
}

export type TrialBalanceTreeRow =
  | {
      kind: 'group';
      key: string;
      node: TrialBalanceTreeNode;
      isOpen: boolean;
      depth: number;
      parentKey: string | null;
    }
  | { kind: 'ledger'; key: string; parentKey: string; depth: number; item: TrialBalanceItem };

export function sortTrialBalanceLedgers(
  items: TrialBalanceItem[],
  sortBy: 'default' | 'alpha_asc' | 'closing_desc'
): TrialBalanceItem[] {
  if (sortBy === 'default') return items;
  const copy = [...items];
  if (sortBy === 'alpha_asc') {
    copy.sort((a, b) => a.ledgerName.localeCompare(b.ledgerName));
  } else if (sortBy === 'closing_desc') {
    copy.sort(
      (a, b) =>
        Math.max(b.closingDrPaise, b.closingCrPaise) - Math.max(a.closingDrPaise, a.closingCrPaise)
    );
  }
  return copy;
}

export function buildTrialBalanceTree(
  items: TrialBalanceItem[],
  groupMetas: TrialBalanceGroupMeta[] = [],
  sortBy: 'default' | 'alpha_asc' | 'closing_desc' = 'default'
): TrialBalanceTreeNode[] {
  const metaById = new Map<string, TrialBalanceGroupMeta>();
  const metaByName = new Map<string, TrialBalanceGroupMeta>();
  for (const g of groupMetas) {
    metaById.set(g.id, g);
    metaByName.set(g.name.trim().toLowerCase(), g);
  }

  const nodeMap = new Map<string, TrialBalanceTreeNode>();

  const ensureGroupNode = (meta: TrialBalanceGroupMeta, visited = new Set<string>()): TrialBalanceTreeNode => {
    const existing = nodeMap.get(meta.id);
    if (existing) return existing;

    visited.add(meta.id);
    let resolvedParentKey: string | null = null;
    if (meta.parentGroupId && !visited.has(meta.parentGroupId)) {
      const parentMeta = metaById.get(meta.parentGroupId);
      if (parentMeta) {
        ensureGroupNode(parentMeta, visited);
        resolvedParentKey = parentMeta.id;
      }
    }

    const node: TrialBalanceTreeNode = {
      key: meta.id,
      groupId: meta.id,
      groupName: meta.name,
      localName: meta.localName ?? null,
      parentKey: resolvedParentKey,
      depth: 0,
      openingDrPaise: 0,
      openingCrPaise: 0,
      debitPaise: 0,
      creditPaise: 0,
      closingDrPaise: 0,
      closingCrPaise: 0,
      ledgerCount: 0,
      children: [],
      ledgers: []
    };
    nodeMap.set(meta.id, node);
    return node;
  };

  for (const item of items) {
    const matchedMeta =
      (item.groupId ? metaById.get(item.groupId) : undefined) ||
      metaByName.get((item.groupName || '').trim().toLowerCase());

    let leafNode: TrialBalanceTreeNode;
    if (matchedMeta) {
      leafNode = ensureGroupNode(matchedMeta);
    } else {
      const fallbackName = item.groupName || 'General';
      const fallbackKey = `name:${fallbackName}`;
      let syn = nodeMap.get(fallbackKey);
      if (!syn) {
        syn = {
          key: fallbackKey,
          groupName: fallbackName,
          parentKey: null,
          depth: 0,
          openingDrPaise: 0,
          openingCrPaise: 0,
          debitPaise: 0,
          creditPaise: 0,
          closingDrPaise: 0,
          closingCrPaise: 0,
          ledgerCount: 0,
          children: [],
          ledgers: []
        };
        nodeMap.set(fallbackKey, syn);
      }
      leafNode = syn;
    }
    leafNode.ledgers.push(item);
  }

  const roots: TrialBalanceTreeNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.parentKey && nodeMap.has(node.parentKey)) {
      nodeMap.get(node.parentKey)!.children.push(node);
    } else {
      node.parentKey = null;
      roots.push(node);
    }
  }

  const sortNodes = (nodes: TrialBalanceTreeNode[]) => {
    if (sortBy === 'alpha_asc') {
      nodes.sort((a, b) => a.groupName.localeCompare(b.groupName));
    } else if (sortBy === 'closing_desc') {
      nodes.sort(
        (a, b) =>
          Math.max(b.closingDrPaise, b.closingCrPaise) - Math.max(a.closingDrPaise, a.closingCrPaise)
      );
    }
  };

  const rollUp = (node: TrialBalanceTreeNode, depth: number) => {
    node.depth = depth;
    node.ledgers = sortTrialBalanceLedgers(node.ledgers, sortBy);
    let opDr = 0;
    let opCr = 0;
    let dr = 0;
    let cr = 0;
    let clDr = 0;
    let clCr = 0;
    let count = 0;

    for (const child of node.children) {
      rollUp(child, depth + 1);
      opDr += child.openingDrPaise;
      opCr += child.openingCrPaise;
      dr += child.debitPaise;
      cr += child.creditPaise;
      clDr += child.closingDrPaise;
      clCr += child.closingCrPaise;
      count += child.ledgerCount;
    }
    for (const l of node.ledgers) {
      if (l.openingType === 'Dr') opDr += l.openingPaise;
      else opCr += l.openingPaise;
      dr += l.debitPaise;
      cr += l.creditPaise;
      clDr += l.closingDrPaise;
      clCr += l.closingCrPaise;
      count += 1;
    }

    sortNodes(node.children);
    node.openingDrPaise = opDr;
    node.openingCrPaise = opCr;
    node.debitPaise = dr;
    node.creditPaise = cr;
    node.closingDrPaise = clDr;
    node.closingCrPaise = clCr;
    node.ledgerCount = count;
  };

  for (const root of roots) rollUp(root, 0);
  sortNodes(roots);
  return roots;
}

export function isGroupNodeOpen(
  node: TrialBalanceTreeNode,
  expandedGroups: Set<string>,
  forceExpanded: boolean
): boolean {
  return forceExpanded || expandedGroups.has(node.key) || expandedGroups.has(node.groupName);
}

export function flattenTrialBalanceTree(
  roots: TrialBalanceTreeNode[],
  expandedGroups: Set<string>,
  forceExpanded: boolean
): TrialBalanceTreeRow[] {
  const out: TrialBalanceTreeRow[] = [];
  const walk = (node: TrialBalanceTreeNode) => {
    const isOpen = isGroupNodeOpen(node, expandedGroups, forceExpanded);
    out.push({
      kind: 'group',
      key: `grp:${node.key}`,
      node,
      isOpen,
      depth: node.depth,
      parentKey: node.parentKey ? `grp:${node.parentKey}` : null
    });
    if (isOpen) {
      for (const child of node.children) walk(child);
      for (const item of node.ledgers) {
        out.push({
          kind: 'ledger',
          key: `ldg:${node.key}:${item.ledgerId}`,
          parentKey: `grp:${node.key}`,
          depth: node.depth + 1,
          item
        });
      }
    }
  };
  for (const root of roots) walk(root);
  return out;
}

export function collectTrialBalanceGroupKeys(roots: TrialBalanceTreeNode[]): string[] {
  const keys: string[] = [];
  const walk = (node: TrialBalanceTreeNode) => {
    keys.push(node.key);
    for (const child of node.children) walk(child);
  };
  for (const root of roots) walk(root);
  return keys;
}
