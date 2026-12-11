import type { SqliteDatabase } from '../types';
import { withAudit } from '../../engine/audit/withAudit';
import {
  cascadeDescendantGroupUpdates,
  detectAccountGroupCycle,
  resolveDefaultFsLineForNature
} from './groupHierarchyHelper';
export {
  getGroupSummaryTreeQuery,
  type GroupSummaryLedgerItem,
  type GroupSummaryNode
} from './groupSummaryTreeQuery';

export interface GroupRecord {
  id: string;
  name: string;
  local_name?: string | null;
  alias?: string | null;
  parent_group_id: string | null;
  nature: string;
  affects_gross_profit: number;
  behaves_like_subledger?: number;
  nett_debit_credit?: number;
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
    local_name?: string | null;
    alias?: string | null;
    parent_group_id?: string | null;
    nature: string;
    affects_gross_profit?: boolean;
    behaves_like_subledger?: boolean;
    nett_debit_credit?: boolean;
    fs_line_code?: string | null;
    maturity_class?: string;
  }
): GroupRecord {
  const name = group.name ? group.name.trim() : '';
  if (!name) throw new Error('Group name is required.');

  const dup = db
    .prepare('SELECT id FROM account_groups WHERE LOWER(name) = LOWER(?)')
    .get(name) as { id: string } | undefined;
  if (dup) throw new Error(`Account group "${name}" already exists.`);

  const parentGroupId = group.parent_group_id?.trim() || null;
  let effectiveNature = group.nature || 'Asset';
  let fsLineCode = group.fs_line_code || null;

  if (parentGroupId) {
    const parent = getGroupByIdQuery(db, parentGroupId);
    if (!parent) throw new Error(`Parent group "${parentGroupId}" not found.`);
    effectiveNature = parent.nature;
    if (!fsLineCode && parent.fs_line_code) fsLineCode = parent.fs_line_code;
  } else {
    const isGp =
      (effectiveNature === 'Income' || effectiveNature === 'Expense') && Boolean(group.affects_gross_profit);
    if (!fsLineCode && name.toLowerCase() !== 'suspense a/c') {
      fsLineCode = resolveDefaultFsLineForNature(db, effectiveNature, isGp);
    }
  }

  const affectsGp =
    (effectiveNature === 'Income' || effectiveNature === 'Expense') && Boolean(group.affects_gross_profit) ? 1 : 0;

  return withAudit({
    db,
    entityType: 'account_group',
    entityId: group.id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO account_groups (
          id, name, local_name, alias, parent_group_id, nature, affects_gross_profit,
          behaves_like_subledger, nett_debit_credit,
          is_default, is_system, is_template, fs_line_code, maturity_class
        ) VALUES (
          @id, @name, @local_name, @alias, @parent_group_id, @nature, @affects_gross_profit,
          @behaves_like_subledger, @nett_debit_credit,
          0, 0, 0, @fs_line_code, @maturity_class
        )
      `).run({
        id: group.id,
        name,
        local_name: group.local_name ?? null,
        alias: group.alias?.trim() || null,
        parent_group_id: parentGroupId,
        nature: effectiveNature,
        affects_gross_profit: affectsGp,
        behaves_like_subledger: group.behaves_like_subledger ? 1 : 0,
        nett_debit_credit: group.nett_debit_credit ? 1 : 0,
        fs_line_code: fsLineCode,
        maturity_class: group.maturity_class || 'NA'
      });
      return getGroupByIdQuery(db, group.id)!;
    },
    loadAfter: (created) => created
  });
}

export function updateGroupQuery(
  db: SqliteDatabase,
  group: {
    id: string;
    name?: string;
    local_name?: string | null;
    alias?: string | null;
    parent_group_id?: string | null;
    nature?: string;
    affects_gross_profit?: boolean;
    behaves_like_subledger?: boolean;
    nett_debit_credit?: boolean;
    fs_line_code?: string | null;
    maturity_class?: string;
    cascade_to_children?: boolean;
  }
): GroupRecord {
  const existing = getGroupByIdQuery(db, group.id);
  if (!existing) throw new Error(`Group with id ${group.id} not found.`);

  const nextName = group.name !== undefined ? group.name.trim() : existing.name;
  if (!nextName) throw new Error('Group name cannot be empty.');

  if (nextName.toLowerCase() !== existing.name.toLowerCase()) {
    const dup = db
      .prepare('SELECT id FROM account_groups WHERE LOWER(name) = LOWER(?) AND id != ?')
      .get(nextName, group.id) as { id: string } | undefined;
    if (dup) throw new Error(`Account group name "${nextName}" is already used by another group.`);
  }

  const nextParentId =
    group.parent_group_id !== undefined ? group.parent_group_id?.trim() || null : existing.parent_group_id;

  const allGroups = getAllGroupsQuery(db);
  if (nextParentId) {
    if (nextParentId === existing.id) throw new Error('A group cannot be its own parent.');
    if (!allGroups.find((g) => g.id === nextParentId)) throw new Error(`Parent group "${nextParentId}" not found.`);
    if (detectAccountGroupCycle(allGroups, existing.id, nextParentId)) {
      throw new Error('Cannot move group under its own sub-group (circular hierarchy).');
    }
  }

  const nextParent = nextParentId ? allGroups.find((g) => g.id === nextParentId) : undefined;
  const oldParent = existing.parent_group_id ? allGroups.find((g) => g.id === existing.parent_group_id) : undefined;
  const parentChanged = nextParentId !== existing.parent_group_id;

  const effectiveNature = nextParent ? nextParent.nature : group.nature ?? existing.nature;
  const rawAffectsGp =
    group.affects_gross_profit !== undefined ? (group.affects_gross_profit ? 1 : 0) : existing.affects_gross_profit;
  const effectiveAffectsGp = effectiveNature === 'Income' || effectiveNature === 'Expense' ? rawAffectsGp : 0;

  let effectiveFsLine = group.fs_line_code !== undefined ? group.fs_line_code || null : existing.fs_line_code;
  if (group.fs_line_code === undefined) {
    if (nextParent && parentChanged && nextParent.fs_line_code) {
      if (effectiveNature !== existing.nature || existing.fs_line_code === oldParent?.fs_line_code || !existing.fs_line_code) {
        effectiveFsLine = nextParent.fs_line_code;
      }
    } else if (!nextParent && effectiveNature !== existing.nature && nextName.toLowerCase() !== 'suspense a/c') {
      effectiveFsLine = resolveDefaultFsLineForNature(db, effectiveNature, effectiveAffectsGp === 1);
    }
  }

  return withAudit({
    db,
    entityType: 'account_group',
    entityId: group.id,
    action: 'ALTER',
    loadBefore: () => existing,
    operation: () => {
      db.prepare(`
        UPDATE account_groups SET
          name = @name,
          local_name = @local_name,
          alias = @alias,
          parent_group_id = @parent_group_id,
          nature = @nature,
          affects_gross_profit = @affects_gross_profit,
          behaves_like_subledger = @behaves_like_subledger,
          nett_debit_credit = @nett_debit_credit,
          fs_line_code = @fs_line_code,
          maturity_class = @maturity_class
        WHERE id = @id
      `).run({
        id: group.id,
        name: nextName,
        local_name: group.local_name !== undefined ? group.local_name ?? null : existing.local_name ?? null,
        alias: group.alias !== undefined ? (group.alias?.trim() || null) : existing.alias ?? null,
        parent_group_id: nextParentId,
        nature: effectiveNature,
        affects_gross_profit: effectiveAffectsGp,
        behaves_like_subledger:
          group.behaves_like_subledger !== undefined ? (group.behaves_like_subledger ? 1 : 0) : (existing.behaves_like_subledger ?? 0),
        nett_debit_credit:
          group.nett_debit_credit !== undefined ? (group.nett_debit_credit ? 1 : 0) : (existing.nett_debit_credit ?? 0),
        fs_line_code: effectiveFsLine,
        maturity_class: group.maturity_class ?? existing.maturity_class
      });

      cascadeDescendantGroupUpdates(db, {
        groupId: group.id,
        oldNature: existing.nature,
        newNature: effectiveNature,
        newAffectsGrossProfit: effectiveAffectsGp,
        oldFsLineCode: existing.fs_line_code,
        newFsLineCode: effectiveFsLine,
        cascadeFsLineToChildren: group.cascade_to_children
      });

      return getGroupByIdQuery(db, group.id)!;
    },
    loadAfter: (updated) => updated
  });
}

export function deleteGroupQuery(db: SqliteDatabase, id: string): boolean {
  const existing = getGroupByIdQuery(db, id);
  if (!existing) throw new Error(`Group with id ${id} not found.`);
  if (existing.is_system === 1) {
    throw new Error('System groups cannot be deleted, only renamed or moved.');
  }

  const childGroups = (
    db.prepare('SELECT count(*) as count FROM account_groups WHERE parent_group_id = ?').get(id) as { count: number }
  ).count;
  if (childGroups > 0) throw new Error('Cannot delete group that contains child groups.');

  const childLedgers = (
    db.prepare('SELECT count(*) as count FROM ledgers WHERE group_id = ?').get(id) as { count: number }
  ).count;
  if (childLedgers > 0) throw new Error('Cannot delete group that contains ledgers.');

  return withAudit({
    db,
    entityType: 'account_group',
    entityId: id,
    action: 'DELETE',
    loadBefore: () => existing,
    operation: () => {
      db.prepare('DELETE FROM account_groups WHERE id = ?').run(id);
      return true;
    },
    loadAfter: () => null
  });
}
