import type { SqliteDatabase, LedgerRecord } from '../types';

export function getAllLedgersQuery(db: SqliteDatabase): LedgerRecord[] {
  return db.prepare('SELECT * FROM ledgers WHERE is_active = 1 ORDER BY name ASC').all() as LedgerRecord[];
}

export function getLedgerByIdQuery(db: SqliteDatabase, id: string): LedgerRecord | null {
  const row = db.prepare('SELECT * FROM ledgers WHERE id = ?').get(id) as LedgerRecord | undefined;
  return row || null;
}

export function insertLedgerQuery(db: SqliteDatabase, ledger: LedgerRecord): LedgerRecord {
  const stmt = db.prepare(`
    INSERT INTO ledgers (
      id, name, alias, group_id, opening_balance_paise, opening_balance_type,
      is_bank_or_cash, is_tax_ledger, tax_rate_percent, gstin, state,
      state_code, pan, address, phone, email, is_active, created_at, updated_at
    ) VALUES (
      @id, @name, @alias, @group_id, @opening_balance_paise, @opening_balance_type,
      @is_bank_or_cash, @is_tax_ledger, @tax_rate_percent, @gstin, @state,
      @state_code, @pan, @address, @phone, @email, @is_active, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
  `);

  stmt.run({
    id: ledger.id,
    name: ledger.name,
    alias: ledger.alias ?? null,
    group_id: ledger.group_id,
    opening_balance_paise: Math.round(ledger.opening_balance_paise || 0), // Integer paise
    opening_balance_type: ledger.opening_balance_type || 'Dr',
    is_bank_or_cash: ledger.is_bank_or_cash ? 1 : 0,
    is_tax_ledger: ledger.is_tax_ledger ? 1 : 0,
    tax_rate_percent: ledger.tax_rate_percent || 0,
    gstin: ledger.gstin ?? null,
    state: ledger.state ?? null,
    state_code: ledger.state_code ?? null,
    pan: ledger.pan ?? null,
    address: ledger.address ?? null,
    phone: ledger.phone ?? null,
    email: ledger.email ?? null,
    is_active: ledger.is_active !== undefined ? ledger.is_active : 1
  });

  return getLedgerByIdQuery(db, ledger.id)!;
}

export function updateLedgerQuery(db: SqliteDatabase, ledger: Partial<LedgerRecord> & { id: string }): LedgerRecord {
  const existing = getLedgerByIdQuery(db, ledger.id);
  if (!existing) {
    throw new Error(`Ledger with id ${ledger.id} not found`);
  }

  const updated: LedgerRecord = { ...existing, ...ledger, updated_at: new Date().toISOString() };
  const stmt = db.prepare(`
    UPDATE ledgers SET
      name = @name, alias = @alias, group_id = @group_id,
      opening_balance_paise = @opening_balance_paise, opening_balance_type = @opening_balance_type,
      is_bank_or_cash = @is_bank_or_cash, is_tax_ledger = @is_tax_ledger,
      tax_rate_percent = @tax_rate_percent, gstin = @gstin, state = @state,
      state_code = @state_code, pan = @pan, address = @address, phone = @phone,
      email = @email, is_active = @is_active, updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `);

  stmt.run({
    id: updated.id,
    name: updated.name,
    alias: updated.alias ?? null,
    group_id: updated.group_id,
    opening_balance_paise: Math.round(updated.opening_balance_paise || 0),
    opening_balance_type: updated.opening_balance_type || 'Dr',
    is_bank_or_cash: updated.is_bank_or_cash ? 1 : 0,
    is_tax_ledger: updated.is_tax_ledger ? 1 : 0,
    tax_rate_percent: updated.tax_rate_percent || 0,
    gstin: updated.gstin ?? null,
    state: updated.state ?? null,
    state_code: updated.state_code ?? null,
    pan: updated.pan ?? null,
    address: updated.address ?? null,
    phone: updated.phone ?? null,
    email: updated.email ?? null,
    is_active: updated.is_active !== undefined ? updated.is_active : 1
  });

  return getLedgerByIdQuery(db, ledger.id)!;
}
