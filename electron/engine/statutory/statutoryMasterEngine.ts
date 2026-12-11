/**
 * electron/engine/statutory/statutoryMasterEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 5A Single Source of Truth for All Statutory Rules (Part B / Section 6.2):
 *   - `getStatutoryValue(db, key, onDate)` resolves the exact rule in force on
 *     `onDate` (respecting user overrides and effective date ranges so
 *     back-dated vouchers always apply the law active on their voucher date).
 *   - `checkDataAgainstStatutoryRule` scans company vouchers against updated
 *     limits (e.g. Section 40A(3) cash limit) and lists impacted entries.
 * ---------------------------------------------------------------------------
 */

import type { SqliteDatabase } from '../../db/types';

export type StatutoryDomain =
  | 'GST'
  | 'TDS_TCS'
  | 'INCOME_TAX'
  | 'EINVOICE_EWAY'
  | 'DUE_DATES'
  | 'ITC'
  | 'DEPRECIATION'
  | 'MCA_OTHER'
  | 'APP_CONFIG';

export type StatutoryValueType =
  | 'paise'
  | 'basis_points'
  | 'integer'
  | 'boolean'
  | 'date'
  | 'text'
  | 'json';

export interface StatutoryMasterRecord {
  id: string;
  key: string;
  domain: StatutoryDomain;
  label: string;
  valueType: StatutoryValueType;
  valueRaw: string;
  unit: string;
  legalReference: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  packVersion: string;
  sourceNote: string | null;
  isUserOverride: boolean;
  linkedTargets: string[];
}

export interface ResolvedStatutoryValue<T = unknown> {
  key: string;
  value: T;
  valueRaw: string;
  valueType: StatutoryValueType;
  effectiveFrom: string;
  effectiveTo: string | null;
  legalReference: string;
  packVersion: string;
  isUserOverride: boolean;
}

export function parseTypedStatutoryValue(valueType: StatutoryValueType, raw: string): unknown {
  switch (valueType) {
    case 'paise':
    case 'basis_points':
    case 'integer':
      return Math.round(Number(raw || 0));
    case 'boolean':
      return raw === '1' || raw.toLowerCase() === 'true';
    case 'json':
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    default:
      return String(raw ?? '');
  }
}

export function getStatutoryValue<T = unknown>(
  db: SqliteDatabase,
  key: string,
  onDate: string,
): ResolvedStatutoryValue<T> | null {
  const safeDate = (onDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const row = db
    .prepare(
      `SELECT key, value_type, value_raw, effective_from, effective_to,
              legal_reference, pack_version, is_user_override
       FROM statutory_master
       WHERE key = ?
         AND effective_from <= ?
         AND (effective_to IS NULL OR effective_to = '' OR effective_to >= ?)
       ORDER BY is_user_override DESC, effective_from DESC, pack_version DESC
       LIMIT 1`,
    )
    .get(key, safeDate, safeDate) as
    | {
        key: string;
        value_type: StatutoryValueType;
        value_raw: string;
        effective_from: string;
        effective_to: string | null;
        legal_reference: string;
        pack_version: string;
        is_user_override: number;
      }
    | undefined;

  if (!row) return null;
  return {
    key: row.key,
    value: parseTypedStatutoryValue(row.value_type, row.value_raw) as T,
    valueRaw: row.value_raw,
    valueType: row.value_type,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to || null,
    legalReference: row.legal_reference,
    packVersion: row.pack_version,
    isUserOverride: row.is_user_override === 1,
  };
}

export function listStatutoryMasterEntries(
  db: SqliteDatabase,
  domain?: StatutoryDomain,
): StatutoryMasterRecord[] {
  const rows = (
    domain
      ? db.prepare('SELECT * FROM statutory_master WHERE domain = ? ORDER BY key ASC, effective_from DESC').all(domain)
      : db.prepare('SELECT * FROM statutory_master ORDER BY domain ASC, key ASC, effective_from DESC').all()
  ) as Array<Record<string, unknown>>;

  return rows.map((r) => {
    let targets: string[] = [];
    try {
      targets = JSON.parse(String(r.linked_targets_json || '[]'));
    } catch { /* keep empty */ }
    return {
      id: String(r.id),
      key: String(r.key),
      domain: r.domain as StatutoryDomain,
      label: String(r.label),
      valueType: r.value_type as StatutoryValueType,
      valueRaw: String(r.value_raw),
      unit: String(r.unit),
      legalReference: String(r.legal_reference),
      effectiveFrom: String(r.effective_from),
      effectiveTo: r.effective_to ? String(r.effective_to) : null,
      packVersion: String(r.pack_version),
      sourceNote: r.source_note ? String(r.source_note) : null,
      isUserOverride: Number(r.is_user_override || 0) === 1,
      linkedTargets: targets,
    };
  });
}

export function setUserStatutoryOverride(
  db: SqliteDatabase,
  params: {
    key: string;
    effectiveFrom: string;
    valueRaw: string;
    sourceNote?: string;
  },
): void {
  const base = db
    .prepare('SELECT * FROM statutory_master WHERE key = ? ORDER BY effective_from DESC LIMIT 1')
    .get(params.key) as Record<string, unknown> | undefined;
  if (!base) throw new Error(`Unknown statutory key: ${params.key}`);

  const id = `${params.key}@${params.effectiveFrom}:override`;
  db.prepare(
    `INSERT INTO statutory_master
      (id, key, domain, label, value_type, value_raw, unit, legal_reference,
       effective_from, effective_to, pack_version, source_note, is_user_override, linked_targets_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 1, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key, effective_from, is_user_override) DO UPDATE SET
       value_raw = excluded.value_raw,
       source_note = excluded.source_note,
       updated_at = CURRENT_TIMESTAMP`,
  ).run(
    id,
    params.key,
    base.domain,
    base.label,
    base.value_type,
    params.valueRaw,
    base.unit,
    base.legal_reference,
    params.effectiveFrom,
    base.pack_version,
    params.sourceNote || 'Customized by user',
    base.linked_targets_json || '[]',
  );
}

export interface RuleImpactItem {
  voucherId: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  amountPaise: number;
  detail: string;
}

export function checkDataAgainstCashLimitRule(
  db: SqliteDatabase,
  asOfDate: string,
): RuleImpactItem[] {
  const limitRule = getStatutoryValue<number>(db, 'law.cash.expense_limit_40a3_paise', asOfDate);
  if (!limitRule || typeof limitRule.value !== 'number' || limitRule.value <= 0) return [];

  const rows = db
    .prepare(
      `SELECT v.id, v.voucher_number, v.voucher_type, v.date, v.total_paise
       FROM vouchers v
       WHERE v.is_cancelled = 0
         AND v.voucher_type = 'Payment'
         AND v.date >= ?
         AND v.total_paise > ?
         AND EXISTS (
           SELECT 1 FROM voucher_entries ve
           JOIN ledgers l ON l.id = ve.ledger_id
           WHERE ve.voucher_id = v.id AND LOWER(l.name) LIKE '%cash%'
         )
       ORDER BY v.date DESC
       LIMIT 200`,
    )
    .all(limitRule.effectiveFrom, limitRule.value) as Array<{
    id: string;
    voucher_number: string;
    voucher_type: string;
    date: string;
    total_paise: number;
  }>;

  return rows.map((r) => ({
    voucherId: r.id,
    voucherNumber: r.voucher_number,
    voucherType: r.voucher_type,
    date: r.date,
    amountPaise: r.total_paise,
    detail: `Cash payment exceeds rule limit (${limitRule.legalReference})`,
  }));
}
