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
