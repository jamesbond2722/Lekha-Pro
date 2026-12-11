import type { SqliteDatabase } from '../types';
import { getFormatKeys } from '../../engine/reports/statementFormatKeys';

export interface SelfCheckResult {
  passed: boolean;
  errors: string[];
}

export function runCompanySelfCheck(db: SqliteDatabase, formatCode: string): SelfCheckResult {
  const errors: string[] = [];

  // 1. Exactly 28 system groups exist
  const systemGroupsCount = (
    db.prepare('SELECT COUNT(*) as count FROM account_groups WHERE is_system = 1').get() as { count: number }
  ).count;
  if (systemGroupsCount !== 28) {
    errors.push(`Expected exactly 28 system groups, found ${systemGroupsCount}`);
  }

  // 2. Every group (except Suspense A/c) has a fs_line_code that exists in the attached primary format
  const invalidGroups = db.prepare(`
    SELECT name, fs_line_code FROM account_groups 
    WHERE name != 'Suspense A/c' 
      AND (fs_line_code IS NULL OR fs_line_code NOT IN (
        SELECT line_code FROM fs_lines WHERE format_code = ?
      ))
  `).all(formatCode) as Array<{ name: string; fs_line_code: string | null }>;

  if (invalidGroups.length > 0) {
    const names = invalidGroups.map((g) => g.name).join(', ');
    errors.push(`Groups without valid statement line: ${names}`);
  }

  // 3. Every seeded ledger resolves to a statement line
  const invalidLedgers = db.prepare(`
    SELECT l.name 
    FROM ledgers l
    JOIN account_groups g ON l.group_id = g.id
    WHERE COALESCE(l.fs_line_override, g.fs_line_code) IS NULL
       OR COALESCE(l.fs_line_override, g.fs_line_code) NOT IN (
         SELECT line_code FROM fs_lines WHERE format_code = ?
       )
  `).all(formatCode) as Array<{ name: string }>;

  if (invalidLedgers.length > 0) {
    const names = invalidLedgers.map((l) => l.name).join(', ');
    errors.push(`Ledgers without valid statement line: ${names}`);
  }

  // 4. Primary format mandatory lines exist
  const mandatoryLines = getFormatKeys(formatCode).mandatoryLines;
  for (const mCode of mandatoryLines) {
    const found = db.prepare('SELECT 1 FROM fs_lines WHERE format_code = ? AND line_code = ?').get(formatCode, mCode);
    if (!found) {
      errors.push(`Mandatory statement line missing in ${formatCode}: ${mCode}`);
    }
  }

  // 5. Total balance on empty company: zero vouchers exist, trial balance is 0
  const voucherCount = (db.prepare('SELECT COUNT(*) as count FROM vouchers').get() as { count: number }).count;
  if (voucherCount === 0) {
    const totals = db.prepare(`
      SELECT 
        SUM(CASE WHEN opening_balance_type = 'Dr' THEN opening_balance_paise ELSE 0 END) as dr,
        SUM(CASE WHEN opening_balance_type = 'Cr' THEN opening_balance_paise ELSE 0 END) as cr
      FROM ledgers
    `).get() as { dr: number | null; cr: number | null };
    const diff = (totals.dr || 0) - (totals.cr || 0);
    if (diff !== 0) {
      errors.push(`Opening trial balance is unbalanced: Dr=${totals.dr}, Cr=${totals.cr}, diff=${diff}`);
    }
  }

  // 6. Unmapped accounts = 0
  const unmappedCount = invalidGroups.length + invalidLedgers.length;
  if (unmappedCount > 0) {
    errors.push(`Unmapped accounts must be 0, found ${unmappedCount}`);
  }

  return {
    passed: errors.length === 0,
    errors
  };
}
