import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import type { TallyParsedGroup } from '../../src/shared/tallyImportTypes';

const TALLY_GROUP_ALIASES: Record<string, string> = {
  'primary': 'Primary',
  'bank occ a/c': 'Bank OD A/c',
  'bank od accounts': 'Bank OD A/c',
  'bank accounts': 'Bank Accounts',
  'cash in hand': 'Cash-in-Hand',
  'cash-in-hand': 'Cash-in-Hand',
  'stock in hand': 'Stock-in-Hand',
  'stock-in-hand': 'Stock-in-Hand',
  'duties and taxes': 'Duties & Taxes',
  'duties & taxes': 'Duties & Taxes',
  'loans and advances (asset)': 'Loans & Advances (Asset)',
  'deposits (asset)': 'Deposits (Asset)',
  'reserves and surplus': 'Reserves & Surplus',
  'retained earnings': 'Reserves & Surplus',
  'profit & loss a/c': 'Reserves & Surplus',
  'p & l a/c': 'Reserves & Surplus',
  'miscellaneous expenses (asset)': 'Misc. Expenses (Asset)',
  'misc. expenses (asset)': 'Misc. Expenses (Asset)',
  'branch / divisions': 'Branch / Divisions',
  'branch/divisions': 'Branch / Divisions',
  'sundry debtors': 'Sundry Debtors',
  'sundry creditors': 'Sundry Creditors',
  'sales accounts': 'Sales Accounts',
  'purchase accounts': 'Purchase Accounts',
  'direct expenses': 'Direct Expenses',
  'indirect expenses': 'Indirect Expenses',
  'direct incomes': 'Direct Incomes',
  'indirect incomes': 'Indirect Incomes',
  'capital account': 'Capital Account',
  'current assets': 'Current Assets',
  'current liabilities': 'Current Liabilities',
  'fixed assets': 'Fixed Assets',
  'loans (liability)': 'Loans (Liability)',
  'secured loans': 'Secured Loans',
  'unsecured loans': 'Unsecured Loans',
  'investments': 'Investments',
  'provisions': 'Provisions',
  'suspense a/c': 'Suspense A/c'
};

export interface GroupRow {
  id: string;
  name: string;
  parent_group_id: string | null;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  affects_gross_profit: number;
  fs_line_code: string | null;
  maturity_class: string | null;
}

export function inferStandardRootGroupName(
  name: string,
  isRevenue?: boolean,
  isDeemedPositive?: boolean,
  affectsGrossProfit?: boolean
): string {
  const lower = (name || '').toLowerCase();
  if (lower.includes('suspense')) return 'Suspense A/c';
  if (lower.includes('cash')) return 'Cash-in-Hand';
  if (lower.includes('bank od') || lower.includes('bank occ') || lower.includes('overdraft')) return 'Bank OD A/c';
  if (lower.includes('bank')) return 'Bank Accounts';
  if (lower.includes('duties') || lower.includes('gst') || lower.includes('tds') || lower.includes('tax')) return 'Duties & Taxes';
  if (lower.includes('debtor') || lower.includes('receivable')) return 'Sundry Debtors';
  if (lower.includes('creditor') || lower.includes('payable')) return 'Sundry Creditors';
  if (lower.includes('stock') || lower.includes('inventory')) return 'Stock-in-Hand';
  if (lower.includes('fixed asset') || lower.includes('machinery') || lower.includes('building') || lower.includes('furniture') || lower.includes('equipment') || lower.includes('vehicle') || lower.includes('computer')) return 'Fixed Assets';
  if (lower.includes('investment') || lower.includes('mutual fund')) return 'Investments';
  if (lower.includes('deposit')) return 'Deposits (Asset)';
  if (lower.includes('advance') && !lower.includes('customer')) return 'Loans & Advances (Asset)';
  if (lower.includes('loan')) return isDeemedPositive ? 'Loans & Advances (Asset)' : 'Loans (Liability)';
  if (lower.includes('provision')) return 'Provisions';
  if (lower.includes('reserve') || lower.includes('surplus') || lower.includes('grant') || lower.includes('fund') || lower.includes('corpus')) return 'Reserves & Surplus';
  if (lower.includes('capital')) return 'Capital Account';
  if (lower.includes('purchase')) return 'Purchase Accounts';
  if (lower.includes('sale')) return 'Sales Accounts';
  if (lower.includes('direct exp')) return 'Direct Expenses';
  if (lower.includes('direct inc')) return 'Direct Incomes';
  if (isRevenue) {
    if (affectsGrossProfit) return isDeemedPositive === false ? 'Direct Incomes' : 'Direct Expenses';
    return isDeemedPositive === false ? 'Indirect Incomes' : 'Indirect Expenses';
  }
  if (lower.includes('expense') || lower.includes('charges') || lower.includes('salary')) return 'Indirect Expenses';
  if (lower.includes('income') || lower.includes('receipt') || lower.includes('fee')) return 'Indirect Incomes';
  return isDeemedPositive === false ? 'Current Liabilities' : 'Current Assets';
}

export function findGroupByNameOrAlias(db: SqliteDatabase, rawName: string): GroupRow | undefined {
  const cleaned = (rawName || '').trim();
  if (!cleaned) return undefined;
  const canonical = TALLY_GROUP_ALIASES[cleaned.toLowerCase()] || cleaned;
  if (canonical === 'Primary') return undefined;
  return (
    (db.prepare('SELECT * FROM account_groups WHERE LOWER(name) = LOWER(?)').get(cleaned) as GroupRow | undefined) ||
    (db.prepare('SELECT * FROM account_groups WHERE LOWER(name) = LOWER(?)').get(canonical) as GroupRow | undefined)
  );
}

export function ensureAccountGroupHierarchy(
  db: SqliteDatabase,
  group: TallyParsedGroup,
  groupMap: Map<string, TallyParsedGroup>,
  visited = new Set<string>(),
  groupOverrides?: Record<string, string>
): { row: GroupRow; created: boolean } {
  const existing = findGroupByNameOrAlias(db, group.name);
  const overrideName = groupOverrides?.[group.name];

  if (existing) {
    if (overrideName) {
      const target = findGroupByNameOrAlias(db, overrideName);
      if (target && target.id !== existing.id) {
        db.prepare(`
          UPDATE account_groups
          SET parent_group_id = ?, nature = ?, fs_line_code = COALESCE(?, fs_line_code), maturity_class = ?
          WHERE id = ?
        `).run(target.id, target.nature, target.fs_line_code, target.maturity_class || 'NA', existing.id);
        return { row: db.prepare('SELECT * FROM account_groups WHERE id = ?').get(existing.id) as GroupRow, created: false };
      }
    }
    return { row: existing, created: false };
  }

  const key = group.name.trim().toLowerCase();
  const effectiveParentName = overrideName || group.parent;
  let parentRow = findGroupByNameOrAlias(db, effectiveParentName);
  if (!parentRow && effectiveParentName && !visited.has(key)) {
    const parentSpec = groupMap.get(effectiveParentName.trim().toLowerCase());
    if (parentSpec) {
      visited.add(key);
      parentRow = ensureAccountGroupHierarchy(db, parentSpec, groupMap, visited, groupOverrides).row;
    }
  }

  if (!parentRow) {
    const inferredRoot = inferStandardRootGroupName(
      group.name,
      group.isRevenue,
      group.isDeemedPositive,
      group.affectsGrossProfit
    );
    parentRow =
      findGroupByNameOrAlias(db, inferredRoot) ||
      findGroupByNameOrAlias(db, 'Current Liabilities') ||
      (db.prepare('SELECT * FROM account_groups WHERE fs_line_code IS NOT NULL LIMIT 1').get() as GroupRow);
  }

  const nature = parentRow.nature;
  const affectsGross =
    typeof group.affectsGrossProfit === 'boolean'
      ? group.affectsGrossProfit ? 1 : 0
      : parentRow.affects_gross_profit;
  const id = `grp_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare(`
    INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default, fs_line_code, maturity_class)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    id,
    group.name.trim(),
    parentRow.id,
    nature,
    affectsGross,
    parentRow.fs_line_code || null,
    parentRow.maturity_class || 'NA'
  );
  return {
    row: db.prepare('SELECT * FROM account_groups WHERE id = ?').get(id) as GroupRow,
    created: true
  };
}

export function repairUnmappedGroups(db: SqliteDatabase): number {
  const unmapped = db
    .prepare("SELECT * FROM account_groups WHERE LOWER(name) != 'suspense a/c' AND (fs_line_code IS NULL OR fs_line_code = '')")
    .all() as GroupRow[];
  let repaired = 0;
  for (const g of unmapped) {
    let resolved: GroupRow | undefined;
    if (g.parent_group_id) {
      const parent = db.prepare('SELECT * FROM account_groups WHERE id = ?').get(g.parent_group_id) as GroupRow | undefined;
      if (parent?.fs_line_code) resolved = parent;
    }
    if (!resolved) {
      const inferred = inferStandardRootGroupName(g.name, g.nature === 'Income' || g.nature === 'Expense', g.nature === 'Asset' || g.nature === 'Expense');
      resolved = findGroupByNameOrAlias(db, inferred);
    }
    if (resolved?.fs_line_code) {
      db.prepare('UPDATE account_groups SET fs_line_code = ?, nature = ? WHERE id = ?').run(resolved.fs_line_code, resolved.nature, g.id);
      repaired++;
    }
  }
  return repaired;
}

export function classifyLedgerFlags(db: SqliteDatabase, groupId: string): { isBankOrCash: number; isTaxLedger: number } {
  let currId: string | null = groupId;
  let depth = 0;
  let isBankOrCash = 0;
  let isTaxLedger = 0;
  while (currId && depth < 12) {
    const row = db
      .prepare('SELECT name, parent_group_id FROM account_groups WHERE id = ?')
      .get(currId) as { name: string; parent_group_id: string | null } | undefined;
    if (!row) break;
    const lower = row.name.toLowerCase();
    if (lower.includes('bank') || lower.includes('cash')) isBankOrCash = 1;
    if (lower.includes('duties & taxes') || lower.includes('tds') || lower.includes('gst')) isTaxLedger = 1;
    currId = row.parent_group_id;
    depth++;
  }
  return { isBankOrCash, isTaxLedger };
}
