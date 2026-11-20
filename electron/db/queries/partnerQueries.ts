import type { SqliteDatabase } from '../types';

export interface PartnerRecord {
  id: string;
  name: string;
  pan: string | null;
  profit_share_bp: number;
  interest_rate_bp: number;
  agreed_capital_paise: number;
  remuneration_terms: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface PartnerInput {
  id?: string;
  name: string;
  pan?: string | null;
  profit_share_bp: number;
  interest_rate_bp?: number;
  agreed_capital_paise?: number;
  remuneration_terms?: string | null;
}

export function getAllPartnersQuery(db: SqliteDatabase): PartnerRecord[] {
  return db.prepare(`
    SELECT * FROM partners
    WHERE is_active = 1
    ORDER BY created_at ASC
  `).all() as PartnerRecord[];
}

export function getPartnerByIdQuery(db: SqliteDatabase, id: string): PartnerRecord | null {
  return (db.prepare('SELECT * FROM partners WHERE id = ?').get(id) as PartnerRecord) || null;
}

export function insertPartnerQuery(db: SqliteDatabase, input: PartnerInput): PartnerRecord {
  if (!input.name || !input.name.trim()) {
    throw new Error('Partner name is required.');
  }

  const id = input.id || `part_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const profitShareBp = Math.round(Number(input.profit_share_bp) || 0);
  const interestRateBp = Math.round(Number(input.interest_rate_bp) || 0);
  const agreedCapitalPaise = Math.round(Number(input.agreed_capital_paise) || 0);

  const stmt = db.prepare(`
    INSERT INTO partners (
      id, name, pan, profit_share_bp, interest_rate_bp, agreed_capital_paise,
      remuneration_terms, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  stmt.run(
    id,
    input.name.trim(),
    input.pan ? input.pan.trim().toUpperCase() : null,
    profitShareBp,
    interestRateBp,
    agreedCapitalPaise,
    input.remuneration_terms ? input.remuneration_terms.trim() : null,
    now,
    now
  );

  // Automatically create Capital, Current, and Drawings ledgers for the partner (Section 3A.3)
  const capGroup = db.prepare("SELECT id FROM account_groups WHERE name = 'Partners'' Capital Accounts' LIMIT 1").get() as { id: string } | undefined;
  const curGroup = db.prepare("SELECT id FROM account_groups WHERE name = 'Partners'' Current Accounts' LIMIT 1").get() as { id: string } | undefined;
  const drwGroup = db.prepare("SELECT id FROM account_groups WHERE name = 'Partners'' Drawings' LIMIT 1").get() as { id: string } | undefined;

  const insertLedger = db.prepare(`
    INSERT OR IGNORE INTO ledgers (
      id, name, alias, group_id, opening_balance_paise, opening_balance_type,
      is_bank_or_cash, is_tax_ledger, tax_rate_percent, is_active,
      partner_id, partner_role, is_reserved, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, 'Dr', 0, 0, 0, 1, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);

  if (capGroup) {
    insertLedger.run(`led_cap_${id}`, `${input.name.trim()} Capital A/c`, null, capGroup.id, id, 'CAPITAL');
  }
  if (curGroup) {
    insertLedger.run(`led_cur_${id}`, `${input.name.trim()} Current A/c`, null, curGroup.id, id, 'CURRENT');
  }
  if (drwGroup) {
    insertLedger.run(`led_drw_${id}`, `${input.name.trim()} Drawings A/c`, null, drwGroup.id, id, 'DRAWINGS');
  }

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'ledger', ?, 'create', ?, 'system', CURRENT_TIMESTAMP)
  `).run(`aud_${Date.now()}`, id, JSON.stringify({ name: input.name, profitShareBp }));

  return getPartnerByIdQuery(db, id)!;
}

export function updatePartnerQuery(
  db: SqliteDatabase,
  input: { id: string } & Partial<PartnerInput>
): PartnerRecord {
  const existing = getPartnerByIdQuery(db, input.id);
  if (!existing) {
    throw new Error(`Partner not found: ${input.id}`);
  }

  const now = new Date().toISOString();
  const name = input.name !== undefined ? input.name.trim() : existing.name;
  const pan = input.pan !== undefined ? (input.pan ? input.pan.trim().toUpperCase() : null) : existing.pan;
  const profitShareBp = input.profit_share_bp !== undefined ? Math.round(Number(input.profit_share_bp)) : existing.profit_share_bp;
  const interestRateBp = input.interest_rate_bp !== undefined ? Math.round(Number(input.interest_rate_bp)) : existing.interest_rate_bp;
  const agreedCapitalPaise = input.agreed_capital_paise !== undefined ? Math.round(Number(input.agreed_capital_paise)) : existing.agreed_capital_paise;
  const remunerationTerms = input.remuneration_terms !== undefined ? input.remuneration_terms : existing.remuneration_terms;

  db.prepare(`
    UPDATE partners
    SET name = ?, pan = ?, profit_share_bp = ?, interest_rate_bp = ?,
        agreed_capital_paise = ?, remuneration_terms = ?, updated_at = ?
    WHERE id = ?
  `).run(name, pan, profitShareBp, interestRateBp, agreedCapitalPaise, remunerationTerms, now, input.id);

  // If partner name changed, update their linked ledger names
  if (name !== existing.name) {
    db.prepare("UPDATE ledgers SET name = ? WHERE partner_id = ? AND partner_role = 'CAPITAL'").run(`${name} Capital A/c`, input.id);
    db.prepare("UPDATE ledgers SET name = ? WHERE partner_id = ? AND partner_role = 'CURRENT'").run(`${name} Current A/c`, input.id);
    db.prepare("UPDATE ledgers SET name = ? WHERE partner_id = ? AND partner_role = 'DRAWINGS'").run(`${name} Drawings A/c`, input.id);
  }

  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'ledger', ?, 'update', ?, 'system', CURRENT_TIMESTAMP)
  `).run(`aud_${Date.now()}`, input.id, JSON.stringify({ old: existing, new: { name, profitShareBp } }));

  return getPartnerByIdQuery(db, input.id)!;
}
