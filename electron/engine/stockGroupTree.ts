export interface StockGroupInput {
  id: string;
  name: string;
  parent_group_id?: string | null;
  created_at?: string;
}

export interface StockItemInput {
  id: string;
  name: string;
  alias?: string | null;
  stock_group_id?: string | null;
  unit_symbol?: string;
  unitSymbol?: string;
  hsn_code?: string;
  hsnCode?: string;
  current_qty_milli?: number;
  currentQtyMilli?: number;
  currentQty?: number;
  standard_selling_rate_paise?: number;
  standardSellingPricePaise?: number;
}

export interface StockItemSummary {
  id: string;
  name: string;
  alias?: string | null;
  hsnCode?: string;
  unitSymbol?: string;
  currentQtyMilli: number;
  currentQty: number;
  sellingRatePaise: number;
}

export interface StockGroupTreeNode {
  id: string;
  name: string;
  parentGroupId: string | null;
  level: number;
  itemCount: number;
  totalItemCount: number;
  items: StockItemSummary[];
  children: StockGroupTreeNode[];
}

export interface StockTreeResult {
  tree: StockGroupTreeNode[];
  ungroupedItems: StockItemSummary[];
  totalGroups: number;
  totalItems: number;
}

/**
 * Checks if setting groupId's parent to targetParentId would cause a cycle.
 * Returns true if cycle would be formed, false if valid.
 */
export function detectStockGroupCycle(
  allGroups: StockGroupInput[],
  groupId: string,
  targetParentId: string | null | undefined
): boolean {
  if (!targetParentId) return false;
  if (targetParentId === groupId) return true;

  const parentMap = new Map<string, string | null>();
  for (const g of allGroups) {
    parentMap.set(g.id, g.parent_group_id || null);
  }

  // Follow targetParentId up its ancestor chain; if we reach groupId, there's a cycle
  let current: string | null | undefined = targetParentId;
  const visited = new Set<string>();

  while (current) {
    if (current === groupId) {
      return true;
    }
    if (visited.has(current)) {
      // Loop detected elsewhere
      break;
    }
    visited.add(current);
    current = parentMap.get(current);
  }

  return false;
}

function mapStockItem(i: StockItemInput): StockItemSummary {
  const qtyMilli = i.currentQtyMilli ?? i.current_qty_milli ?? 0;
  return {
    id: i.id,
    name: i.name,
    alias: i.alias ?? null,
    hsnCode: i.hsnCode ?? i.hsn_code ?? '',
    unitSymbol: i.unitSymbol ?? i.unit_symbol ?? 'Pcs',
    currentQtyMilli: qtyMilli,
    currentQty: i.currentQty ?? qtyMilli / 1000,
    sellingRatePaise: i.standardSellingPricePaise ?? i.standard_selling_rate_paise ?? 0
  };
}

/**
 * Builds a multi-level tree of stock groups and their items.
 * Supports unlimited nesting.
 */
export function buildStockGroupTree(
  groups: StockGroupInput[],
  items: StockItemInput[]
): StockTreeResult {
  // Map items by stock_group_id
  const itemsByGroup = new Map<string, StockItemSummary[]>();
  const ungroupedItems: StockItemSummary[] = [];

  for (const item of items) {
    const summary = mapStockItem(item);
    const grpId = item.stock_group_id;
    if (grpId) {
      const list = itemsByGroup.get(grpId) || [];
      list.push(summary);
      itemsByGroup.set(grpId, list);
    } else {
      ungroupedItems.push(summary);
    }
  }

  // Map children by parent_group_id
  const childrenMap = new Map<string, StockGroupInput[]>();
  const rootGroups: StockGroupInput[] = [];

  const groupIds = new Set(groups.map((g) => g.id));

  for (const g of groups) {
    const parentId = g.parent_group_id;
    if (!parentId || !groupIds.has(parentId)) {
      rootGroups.push(g);
    } else {
      const list = childrenMap.get(parentId) || [];
      list.push(g);
      childrenMap.set(parentId, list);
    }
  }

  function assembleNode(group: StockGroupInput, level: number): StockGroupTreeNode {
    const directItems = itemsByGroup.get(group.id) || [];
    const rawChildren = childrenMap.get(group.id) || [];
    
    // Sort children and items alphabetically
    rawChildren.sort((a, b) => a.name.localeCompare(b.name));
    directItems.sort((a, b) => a.name.localeCompare(b.name));

    const children = rawChildren.map((child) => assembleNode(child, level + 1));
    const childItemCount = children.reduce((acc, c) => acc + c.totalItemCount, 0);

    return {
      id: group.id,
      name: group.name,
      parentGroupId: group.parent_group_id || null,
      level,
      itemCount: directItems.length,
      totalItemCount: directItems.length + childItemCount,
      items: directItems,
      children
    };
  }

  rootGroups.sort((a, b) => a.name.localeCompare(b.name));
  const tree = rootGroups.map((rg) => assembleNode(rg, 0));

  return {
    tree,
    ungroupedItems,
    totalGroups: groups.length,
    totalItems: items.length
  };
}
