import type { SqliteDatabase } from '../types';

export interface GroupTreeLinkRow {
  id: string;
  name?: string;
  parent_group_id: string | null;
  nature: string;
  affects_gross_profit: number;
  fs_line_code: string | null;
}

export interface GroupImpactSummary {
  directLedgerCount: number;
  totalLedgerCount: number;
  childGroupCount: number;
  descendantGroupCount: number;
}

export interface StatementLineOption {
  lineCode: string;
  label: string;
  section: 'BS_LIABILITY' | 'BS_ASSET' | 'PL_INCOME' | 'PL_EXPENSE' | 'PL_APPROPRIATION';
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  formatCode: string;
}

const FALLBACK_DEFAULT_LINES: Record<string, string> = {
  Asset: 'BS.A.C.OTH',
  Liability: 'BS.L.C.OTH',
  Income_GP: 'PL.I.REV',
  Income: 'PL.II.OI',
  Expense_GP: 'PL.IV.COGS',
  Expense: 'PL.IV.OTH'
};

export function detectAccountGroupCycle(
  groups: Array<{ id: string; parent_group_id: string | null }>,
  groupId: string,
  candidateParentId: string | null
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === groupId) return true;

  const parentById = new Map<string, string | null>();
  for (const g of groups) {
    parentById.set(g.id, g.parent_group_id ?? null);
  }

  const visited = new Set<string>([groupId]);
  let curr: string | null = candidateParentId;
  while (curr) {
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = parentById.get(curr) ?? null;
  }
  return false;
}

export function collectDescendantGroupIds(
  groups: Array<{ id: string; parent_group_id: string | null }>,
  rootId: string
): string[] {
  const childrenByParent = new Map<string, string[]>();
  for (const g of groups) {
    if (!g.parent_group_id) continue;
    if (!childrenByParent.has(g.parent_group_id)) childrenByParent.set(g.parent_group_id, []);
    childrenByParent.get(g.parent_group_id)!.push(g.id);
  }

  const descendants: string[] = [];
  const visited = new Set<string>([rootId]);
  const queue: string[] = [...(childrenByParent.get(rootId) || [])];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    descendants.push(id);
    for (const childId of childrenByParent.get(id) || []) {
      queue.push(childId);
    }
  }
  return descendants;
}

export function getActiveStatementFormat(db: SqliteDatabase): string {
  try {
    const row = db.prepare('SELECT statement_format FROM entity_profile LIMIT 1').get() as
      | { statement_format?: string }
      | undefined;
    return row?.statement_format || 'ICAI_NCE';
  } catch {
    return 'ICAI_NCE';
  }
}

export function sectionToNature(section: string): 'Asset' | 'Liability' | 'Income' | 'Expense' {
  if (section === 'BS_ASSET') return 'Asset';
  if (section === 'BS_LIABILITY') return 'Liability';
  if (section === 'PL_INCOME') return 'Income';
  return 'Expense';
}

export function natureToSection(nature: string): string {
  if (nature === 'Asset') return 'BS_ASSET';
  if (nature === 'Liability') return 'BS_LIABILITY';
  if (nature === 'Income') return 'PL_INCOME';
  return 'PL_EXPENSE';
}

export function getStatementLinesForMappingQuery(db: SqliteDatabase): StatementLineOption[] {
  const formatCode = getActiveStatementFormat(db);
  try {
    const rows = db
      .prepare(
        `
        SELECT line_code, label, section
        FROM fs_lines
        WHERE format_code = ? AND formula IS NULL
        ORDER BY sort_order ASC
      `
      )
      .all(formatCode) as Array<{
      line_code: string;
      label: string;
      section: 'BS_LIABILITY' | 'BS_ASSET' | 'PL_INCOME' | 'PL_EXPENSE' | 'PL_APPROPRIATION';
    }>;
    return rows.map((r) => ({
      lineCode: r.line_code,
      label: r.label,
      section: r.section,
      nature: sectionToNature(r.section),
      formatCode
    }));
  } catch {
    return [];
  }
}

export function resolveDefaultFsLineForNature(
  db: SqliteDatabase,
  nature: string,
  affectsGrossProfit: boolean
): string | null {
  const key =
    (nature === 'Income' || nature === 'Expense') && affectsGrossProfit ? `${nature}_GP` : nature;
  const preferred = FALLBACK_DEFAULT_LINES[key] || FALLBACK_DEFAULT_LINES[nature];

  const formatCode = getActiveStatementFormat(db);
  try {
    if (preferred) {
      const exact = db
        .prepare('SELECT line_code FROM fs_lines WHERE format_code = ? AND line_code = ?')
        .get(formatCode, preferred) as { line_code: string } | undefined;
      if (exact) return exact.line_code;
    }

    const section = natureToSection(nature);
    const candidates = db
      .prepare(
        `
        SELECT line_code FROM fs_lines
        WHERE format_code = ? AND section = ? AND formula IS NULL
        ORDER BY sort_order DESC
      `
      )
      .all(formatCode, section) as Array<{ line_code: string }>;
    if (candidates.length > 0) {
      return affectsGrossProfit ? candidates[candidates.length - 1].line_code : candidates[0].line_code;
    }
  } catch {
    /* fallback below for minimal DB */
  }
  return preferred || null;
}

export function getGroupImpactQuery(db: SqliteDatabase, groupId: string): GroupImpactSummary {
  const groups = db.prepare('SELECT id, parent_group_id FROM account_groups').all() as Array<{
    id: string;
    parent_group_id: string | null;
  }>;
  const directChildren = groups.filter((g) => g.parent_group_id === groupId).length;
  const descendants = collectDescendantGroupIds(groups, groupId);
  const allIds = [groupId, ...descendants];

  const directLedgerCount = (
    db.prepare('SELECT COUNT(*) as c FROM ledgers WHERE group_id = ? AND is_active = 1').get(groupId) as {
      c: number;
    }
  ).c;

  const placeholders = allIds.map(() => '?').join(',');
  const totalLedgerCount = (
    db
      .prepare(`SELECT COUNT(*) as c FROM ledgers WHERE group_id IN (${placeholders}) AND is_active = 1`)
      .get(...allIds) as { c: number }
  ).c;

  return {
    directLedgerCount,
    totalLedgerCount,
    childGroupCount: directChildren,
    descendantGroupCount: descendants.length
  };
}

export function cascadeDescendantGroupUpdates(
  db: SqliteDatabase,
  params: {
    groupId: string;
    oldNature: string;
    newNature: string;
    newAffectsGrossProfit: number;
    oldFsLineCode: string | null;
    newFsLineCode: string | null;
    cascadeFsLineToChildren?: boolean;
  }
): number {
  const { groupId, oldNature, newNature, newAffectsGrossProfit, oldFsLineCode, newFsLineCode, cascadeFsLineToChildren } =
    params;

  const allGroups = db
    .prepare('SELECT id, parent_group_id, nature, affects_gross_profit, fs_line_code FROM account_groups')
    .all() as GroupTreeLinkRow[];
  const byId = new Map(allGroups.map((g) => [g.id, g]));
  const descendantIds = collectDescendantGroupIds(allGroups, groupId);
  if (descendantIds.length === 0) return 0;

  const stmt = db.prepare(`
    UPDATE account_groups
    SET nature = @nature,
        affects_gross_profit = @affects_gross_profit,
        fs_line_code = @fs_line_code
    WHERE id = @id
  `);

  const natureChanged = oldNature !== newNature;
  const isBalanceSheetNature = newNature === 'Asset' || newNature === 'Liability';
  let updated = 0;

  for (const descId of descendantIds) {
    const row = byId.get(descId);
    if (!row) continue;

    const childNatureMismatch = row.nature !== newNature;
    const shouldReplaceLine =
      Boolean(cascadeFsLineToChildren) ||
      childNatureMismatch ||
      natureChanged ||
      (oldFsLineCode !== null && row.fs_line_code === oldFsLineCode && newFsLineCode !== null) ||
      (!row.fs_line_code && newFsLineCode !== null);

    const nextFsLine = shouldReplaceLine && newFsLineCode !== null ? newFsLineCode : row.fs_line_code;
    const nextGp = isBalanceSheetNature
      ? 0
      : natureChanged
      ? newAffectsGrossProfit
      : row.affects_gross_profit;

    if (row.nature !== newNature || row.affects_gross_profit !== nextGp || row.fs_line_code !== nextFsLine) {
      stmt.run({
        id: descId,
        nature: newNature,
        affects_gross_profit: nextGp,
        fs_line_code: nextFsLine
      });
      updated++;
    }
  }

  return updated;
}
