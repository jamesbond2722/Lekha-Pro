import type { StockGroup } from '../types';

export interface StockSummaryItemRow {
  id: string;
  name: string;
  stockGroupId?: string | null;
  stockGroupName?: string | null;
  hsnCode: string;
  unitSymbol: string;
  displayClosingQty?: string;
  openingQtyMilli: number;
  openingValuePaise: number;
  inwardQtyMilli: number;
  inwardValuePaise: number;
  outwardQtyMilli: number;
  outwardValuePaise: number;
  closingQtyMilli: number;
  avgRatePaise: number;
  closingValuePaise: number;
}

export interface StockSummaryTreeNode {
  key: string;
  groupId: string;
  name: string;
  parentKey: string | null;
  depth: number;
  openingQtyMilli: number;
  openingValuePaise: number;
  inwardQtyMilli: number;
  inwardValuePaise: number;
  outwardQtyMilli: number;
  outwardValuePaise: number;
  closingQtyMilli: number;
  closingValuePaise: number;
  itemCount: number;
  children: StockSummaryTreeNode[];
  items: StockSummaryItemRow[];
}

export type StockSummaryFlatRow =
  | {
      kind: 'group';
      key: string;
      node: StockSummaryTreeNode;
      isOpen: boolean;
      depth: number;
      parentKey: string | null;
    }
  | {
      kind: 'item';
      key: string;
      parentKey: string | null;
      depth: number;
      item: StockSummaryItemRow;
    };

export function buildStockSummaryTree(
  items: StockSummaryItemRow[],
  stockGroups: StockGroup[] = []
): { roots: StockSummaryTreeNode[]; ungroupedItems: StockSummaryItemRow[] } {
  if (items.length === 0 || stockGroups.length === 0) {
    return { roots: [], ungroupedItems: items };
  }

  const metaById = new Map<string, StockGroup>();
  for (const g of stockGroups) metaById.set(g.id, g);

  const nodeMap = new Map<string, StockSummaryTreeNode>();
  const ungroupedItems: StockSummaryItemRow[] = [];

  const ensureNode = (meta: StockGroup, visited = new Set<string>()): StockSummaryTreeNode => {
    const existing = nodeMap.get(meta.id);
    if (existing) return existing;

    visited.add(meta.id);
    let resolvedParent: string | null = null;
    if (meta.parentGroupId && !visited.has(meta.parentGroupId)) {
      const pMeta = metaById.get(meta.parentGroupId);
      if (pMeta) {
        ensureNode(pMeta, visited);
        resolvedParent = pMeta.id;
      }
    }

    const node: StockSummaryTreeNode = {
      key: `sg:${meta.id}`,
      groupId: meta.id,
      name: meta.name,
      parentKey: resolvedParent ? `sg:${resolvedParent}` : null,
      depth: 0,
      openingQtyMilli: 0,
      openingValuePaise: 0,
      inwardQtyMilli: 0,
      inwardValuePaise: 0,
      outwardQtyMilli: 0,
      outwardValuePaise: 0,
      closingQtyMilli: 0,
      closingValuePaise: 0,
      itemCount: 0,
      children: [],
      items: []
    };
    nodeMap.set(meta.id, node);
    return node;
  };

  for (const item of items) {
    const meta = item.stockGroupId ? metaById.get(item.stockGroupId) : undefined;
    if (!meta) {
      ungroupedItems.push(item);
      continue;
    }
    ensureNode(meta).items.push(item);
  }

  const roots: StockSummaryTreeNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.parentKey && node.parentKey.startsWith('sg:')) {
      const parentId = node.parentKey.slice(3);
      if (nodeMap.has(parentId)) {
        nodeMap.get(parentId)!.children.push(node);
        continue;
      }
    }
    node.parentKey = null;
    roots.push(node);
  }

  const rollUp = (node: StockSummaryTreeNode, depth: number) => {
    node.depth = depth;
    node.children.sort((a, b) => a.name.localeCompare(b.name));
    node.items.sort((a, b) => a.name.localeCompare(b.name));

    let opQty = 0, opVal = 0, inQty = 0, inVal = 0, outQty = 0, outVal = 0, clQty = 0, clVal = 0, cnt = 0;
    for (const c of node.children) {
      rollUp(c, depth + 1);
      opQty += c.openingQtyMilli; opVal += c.openingValuePaise;
      inQty += c.inwardQtyMilli; inVal += c.inwardValuePaise;
      outQty += c.outwardQtyMilli; outVal += c.outwardValuePaise;
      clQty += c.closingQtyMilli; clVal += c.closingValuePaise;
      cnt += c.itemCount;
    }
    for (const it of node.items) {
      opQty += it.openingQtyMilli; opVal += it.openingValuePaise;
      inQty += it.inwardQtyMilli; inVal += it.inwardValuePaise;
      outQty += it.outwardQtyMilli; outVal += it.outwardValuePaise;
      clQty += it.closingQtyMilli; clVal += it.closingValuePaise;
      cnt += 1;
    }
    node.openingQtyMilli = opQty; node.openingValuePaise = opVal;
    node.inwardQtyMilli = inQty; node.inwardValuePaise = inVal;
    node.outwardQtyMilli = outQty; node.outwardValuePaise = outVal;
    node.closingQtyMilli = clQty; node.closingValuePaise = clVal;
    node.itemCount = cnt;
  };

  for (const r of roots) rollUp(r, 0);
  roots.sort((a, b) => a.name.localeCompare(b.name));
  return { roots, ungroupedItems };
}

export function flattenStockSummaryTree(
  roots: StockSummaryTreeNode[],
  ungroupedItems: StockSummaryItemRow[],
  expandedKeys: Set<string>,
  forceExpand: boolean
): StockSummaryFlatRow[] {
  const rows: StockSummaryFlatRow[] = [];
  const walk = (node: StockSummaryTreeNode) => {
    const isOpen = forceExpand || expandedKeys.has(node.key);
    rows.push({ kind: 'group', key: node.key, node, isOpen, depth: node.depth, parentKey: node.parentKey });
    if (isOpen) {
      for (const c of node.children) walk(c);
      for (const item of node.items) {
        rows.push({ kind: 'item', key: `itm:${item.id}`, parentKey: node.key, depth: node.depth + 1, item });
      }
    }
  };
  for (const r of roots) walk(r);
  for (const item of ungroupedItems) {
    rows.push({ kind: 'item', key: `itm:${item.id}`, parentKey: null, depth: 0, item });
  }
  return rows;
}
