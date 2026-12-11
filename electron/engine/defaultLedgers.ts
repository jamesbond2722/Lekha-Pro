import type { SqliteDatabase } from '../db/types';
import { insertLedgerQuery } from '../db/queries/ledgerQueries';

const ROUND_OFF_RE = /round(ing)?[\s_-]*off/i;
const TCS_PAYABLE_RE = /tcs[\s_-]*payable/i;

function resolveGroupId(db: SqliteDatabase, names: string[], fallbackLike: string): string | null {
  for (const name of names) {
    const row = db.prepare('SELECT id FROM account_groups WHERE LOWER(name) = LOWER(?) LIMIT 1').get(name) as
      | { id: string }
      | undefined;
    if (row?.id) return row.id;
  }
  const likeRow = db.prepare('SELECT id FROM account_groups WHERE LOWER(name) LIKE ? LIMIT 1').get(fallbackLike) as
    | { id: string }
    | undefined;
  return likeRow?.id || null;
}

export function ensureRoundOffLedger(db: SqliteDatabase): string | null {
  const existing = db
    .prepare('SELECT id, name FROM ledgers WHERE is_active = 1')
    .all() as Array<{ id: string; name: string }>;
  const hit = existing.find((l) => ROUND_OFF_RE.test(l.name));
  if (hit) return hit.id;

  const groupId = resolveGroupId(db, ['Indirect Expenses'], '%indirect%expense%');
  if (!groupId) return null;

  const id = 'led_round_off';
  insertLedgerQuery(db, {
    id,
    name: 'Round Off',
    group_id: groupId,
    opening_balance_paise: 0,
    opening_balance_type: 'Dr',
    is_bank_or_cash: 0,
    is_tax_ledger: 0,
    tax_rate_percent: 0,
    rate_bp: 0,
    is_reserved: 0,
    is_active: 1
  });
  return id;
}

export function ensureTcsPayableLedger(db: SqliteDatabase): string | null {
  const existing = db
    .prepare('SELECT id, name FROM ledgers WHERE is_active = 1')
    .all() as Array<{ id: string; name: string }>;
  const hit = existing.find((l) => TCS_PAYABLE_RE.test(l.name));
  if (hit) return hit.id;

  const groupId = resolveGroupId(db, ['Duties & Taxes'], '%duties%');
  if (!groupId) return null;

  const id = 'led_tcs_payable';
  insertLedgerQuery(db, {
    id,
    name: 'TCS Payable',
    group_id: groupId,
    opening_balance_paise: 0,
    opening_balance_type: 'Cr',
    is_bank_or_cash: 0,
    is_tax_ledger: 1,
    tax_rate_percent: 0,
    rate_bp: 0,
    is_reserved: 0,
    is_active: 1
  });
  return id;
}

export function ensureDefaultLedgers(db: SqliteDatabase): { roundOffId: string | null } {
  const roundOffId = ensureRoundOffLedger(db);
  return { roundOffId };
}
