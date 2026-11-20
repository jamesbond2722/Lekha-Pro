import type { SqliteDatabase } from '../types';

export interface GroupRecord {
  id: string;
  name: string;
  parent_group_id: string | null;
  nature: string;
  affects_gross_profit: number;
  is_default: number;
  is_system: number;
  is_template: number;
  fs_line_code: string | null;
  maturity_class: string;
}

export function getAllGroupsQuery(db: SqliteDatabase): GroupRecord[] {
  return db.prepare('SELECT * FROM account_groups ORDER BY name ASC').all() as GroupRecord[];
}

export function getGroupByIdQuery(db: SqliteDatabase, id: string): GroupRecord | null {
  const row = db.prepare('SELECT * FROM account_groups WHERE id = ?').get(id) as GroupRecord | undefined;
  return row || null;
}

export function insertGroupQuery(
  db: SqliteDatabase,
  group: {
    id: string;
    name: string;
    parent_group_id?: string | null;
    nature: string;
    affects_gross_profit?: boolean;
    fs_line_code?: string | null;
    maturity_class?: string;
  }
): GroupRecord {
  // Inherit fs_line_code from parent if not specified
  let fsLineCode = group.fs_line_code || null;
  if (!fsLineCode && group.parent_group_id) {
    const parent = getGroupByIdQuery(db, group.parent_group_id);
    if (parent?.fs_line_code) {
      fsLineCode = parent.fs_line_code;
    }
  }

  db.prepare(`
    INSERT INTO account_groups (
      id, name, parent_group_id, nature, affects_gross_profit,
      is_default, is_system, is_template, fs_line_code, maturity_class
    ) VALUES (
      @id, @name, @parent_group_id, @nature, @affects_gross_profit,
      0, 0, 0, @fs_line_code, @maturity_class
    )
  `).run({
    id: group.id,
    name: group.name,
    parent_group_id: group.parent_group_id ?? null,
    nature: group.nature,
    affects_gross_profit: group.affects_gross_profit ? 1 : 0,
    fs_line_code: fsLineCode,
    maturity_class: group.maturity_class || 'NA'
  });

  return getGroupByIdQuery(db, group.id)!;
}

export function updateGroupQuery(
  db: SqliteDatabase,
  group: {
    id: string;
    name?: string;
    parent_group_id?: string | null;
    nature?: string;
    affects_gross_profit?: boolean;
    fs_line_code?: string | null;
    maturity_class?: string;
  }
): GroupRecord {
  const existing = getGroupByIdQuery(db, group.id);
  if (!existing) {
    throw new Error(`Group with id ${group.id} not found.`);
  }

  if (existing.is_system === 1) {
    if (group.name && group.name !== existing.name) {
      throw new Error('System groups cannot be renamed or deleted.');
    }
  }

  db.prepare(`
    UPDATE account_groups SET
      name = @name,
      parent_group_id = @parent_group_id,
      nature = @nature,
      affects_gross_profit = @affects_gross_profit,
      fs_line_code = @fs_line_code,
      maturity_class = @maturity_class
    WHERE id = @id
  `).run({
    id: group.id,
    name: group.name ?? existing.name,
    parent_group_id: group.parent_group_id !== undefined ? group.parent_group_id : existing.parent_group_id,
    nature: group.nature ?? existing.nature,
    affects_gross_profit: group.affects_gross_profit !== undefined ? (group.affects_gross_profit ? 1 : 0) : existing.affects_gross_profit,
    fs_line_code: group.fs_line_code !== undefined ? group.fs_line_code : existing.fs_line_code,
    maturity_class: group.maturity_class ?? existing.maturity_class
  });

  return getGroupByIdQuery(db, group.id)!;
}

export function deleteGroupQuery(db: SqliteDatabase, id: string): boolean {
  const existing = getGroupByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Group with id ${id} not found.`);
  }

  if (existing.is_system === 1) {
    throw new Error('System groups cannot be renamed or deleted.');
  }

  const childGroups = (
    db.prepare('SELECT count(*) as count FROM account_groups WHERE parent_group_id = ?').get(id) as { count: number }
  ).count;
  if (childGroups > 0) {
    throw new Error('Cannot delete group that contains child groups.');
  }

  const childLedgers = (
    db.prepare('SELECT count(*) as count FROM ledgers WHERE group_id = ?').get(id) as { count: number }
  ).count;
  if (childLedgers > 0) {
    throw new Error('Cannot delete group that contains ledgers.');
  }

  db.prepare('DELETE FROM account_groups WHERE id = ?').run(id);
  return true;
}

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

export function getGroupSummaryTreeQuery(db: SqliteDatabase): GroupSummaryNode[] {
  const groups = db.prepare('SELECT * FROM account_groups ORDER BY name ASC').all() as any[];

  // Calculate closing balance for all active ledgers
  const ledgerRows = db.prepare(`
    SELECT 
      l.id, l.name, l.group_id, l.opening_balance_paise, l.opening_balance_type,
      COALESCE(SUM(CASE WHEN ve.type = 'Dr' AND v.is_cancelled = 0 THEN ve.amount_paise ELSE 0 END), 0) as voucher_dr,
      COALESCE(SUM(CASE WHEN ve.type = 'Cr' AND v.is_cancelled = 0 THEN ve.amount_paise ELSE 0 END), 0) as voucher_cr
    FROM ledgers l
    LEFT JOIN voucher_entries ve ON l.id = ve.ledger_id
    LEFT JOIN vouchers v ON ve.voucher_id = v.id
    WHERE l.is_active = 1
    GROUP BY l.id
  `).all() as any[];

  // Group ID -> direct balances
  const groupDirectBalances = new Map<string, { dr: number; cr: number; count: number }>();
  for (const g of groups) {
    groupDirectBalances.set(g.id, { dr: 0, cr: 0, count: 0 });
  }

  for (const l of ledgerRows) {
    const entry = groupDirectBalances.get(l.group_id);
    if (entry) {
      const opDr = l.opening_balance_type === 'Dr' ? l.opening_balance_paise : 0;
      const opCr = l.opening_balance_type === 'Cr' ? l.opening_balance_paise : 0;
      entry.dr += opDr + l.voucher_dr;
      entry.cr += opCr + l.voucher_cr;
      entry.count += 1;
    }
  }

  // Build tree nodes
  const nodeMap = new Map<string, GroupSummaryNode>();
  for (const g of groups) {
    const dir = groupDirectBalances.get(g.id) || { dr: 0, cr: 0, count: 0 };
    nodeMap.set(g.id, {
      id: g.id,
      name: g.name,
      parentGroupId: g.parent_group_id || null,
      nature: g.nature,
      affectsGrossProfit: g.affects_gross_profit === 1,
      isSystem: g.is_system === 1,
      fsLineCode: g.fs_line_code || null,
      ledgerCount: dir.count,
      closingDebitPaise: dir.dr,
      closingCreditPaise: dir.cr,
      netBalancePaise: Math.abs(dir.dr - dir.cr),
      balanceType: dir.dr >= dir.cr ? 'Dr' : 'Cr',
      children: []
    });
  }

  // Connect hierarchy
  const rootNodes: GroupSummaryNode[] = [];
  for (const g of groups) {
    const node = nodeMap.get(g.id)!;
    if (g.parent_group_id && nodeMap.has(g.parent_group_id)) {
      nodeMap.get(g.parent_group_id)!.children.push(node);
    } else {
      rootNodes.push(node);
    }
  }

  // Roll up child balances to parent nodes
  function rollUp(node: GroupSummaryNode): { dr: number; cr: number; count: number } {
    let totDr = node.closingDebitPaise;
    let totCr = node.closingCreditPaise;
    let totCount = node.ledgerCount;

    for (const child of node.children) {
      const childTot = rollUp(child);
      totDr += childTot.dr;
      totCr += childTot.cr;
      totCount += childTot.count;
    }

    node.closingDebitPaise = totDr;
    node.closingCreditPaise = totCr;
    node.ledgerCount = totCount;
    node.netBalancePaise = Math.abs(totDr - totCr);
    node.balanceType = totDr >= totCr ? 'Dr' : 'Cr';

    return { dr: totDr, cr: totCr, count: totCount };
  }

  for (const root of rootNodes) {
    rollUp(root);
  }

  return rootNodes;
}
