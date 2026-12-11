import type { SqliteDatabase, LedgerRecord } from '../types';
import { withAudit } from '../../engine/audit/withAudit';

export function getAllLedgersQuery(db: SqliteDatabase): LedgerRecord[] {
  return db
    .prepare('SELECT l.*, g.name AS group_name FROM ledgers l LEFT JOIN account_groups g ON l.group_id = g.id WHERE l.is_active = 1 ORDER BY l.name ASC')
    .all() as LedgerRecord[];
}

export function getLedgerByIdQuery(db: SqliteDatabase, id: string): LedgerRecord | null {
  const row = db
    .prepare('SELECT l.*, g.name AS group_name FROM ledgers l LEFT JOIN account_groups g ON l.group_id = g.id WHERE l.id = ?')
    .get(id) as LedgerRecord | undefined;
  return row || null;
}

export function getLedgerVoucherCountQuery(db: SqliteDatabase, id: string): number {
  const row = db.prepare('SELECT count(*) as count FROM voucher_entries WHERE ledger_id = ?').get(id) as { count: number } | undefined;
  return row?.count || 0;
}

export function insertLedgerQuery(db: SqliteDatabase, ledger: LedgerRecord): LedgerRecord {
  return withAudit({
    db,
    entityType: 'ledger',
    entityId: ledger.id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      const stmt = db.prepare(`
        INSERT INTO ledgers (
          id, name, local_name, alias, group_id, opening_balance_paise, opening_balance_type,
          is_bank_or_cash, is_tax_ledger, tax_rate_percent, rate_bp, gstin, state,
          state_code, city, pincode, pan, address, phone, email,
          credit_period_days, credit_limit_paise, bank_account_no, bank_ifsc,
          bank_name, bank_branch, fs_line_override, maturity, msme_status,
          udyam_no, partner_id, partner_role, is_reserved, is_active,
          created_at, updated_at
        ) VALUES (
          @id, @name, @local_name, @alias, @group_id, @opening_balance_paise, @opening_balance_type,
          @is_bank_or_cash, @is_tax_ledger, @tax_rate_percent, @rate_bp, @gstin, @state,
          @state_code, @city, @pincode, @pan, @address, @phone, @email,
          @credit_period_days, @credit_limit_paise, @bank_account_no, @bank_ifsc,
          @bank_name, @bank_branch, @fs_line_override, @maturity, @msme_status,
          @udyam_no, @partner_id, @partner_role, @is_reserved, @is_active,
          CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);

      const rateBp = ledger.rate_bp !== undefined
        ? ledger.rate_bp
        : (ledger.tax_rate_percent || 0) * 100;
      const taxRatePercent = ledger.tax_rate_percent !== undefined
        ? ledger.tax_rate_percent
        : Math.round(rateBp / 100);

      stmt.run({
        id: ledger.id,
        name: ledger.name,
        local_name: ledger.local_name ?? null,
        alias: ledger.alias ?? null,
        group_id: ledger.group_id,
        opening_balance_paise: Math.round(ledger.opening_balance_paise || 0),
        opening_balance_type: ledger.opening_balance_type || 'Dr',
        is_bank_or_cash: ledger.is_bank_or_cash ? 1 : 0,
        is_tax_ledger: ledger.is_tax_ledger ? 1 : 0,
        tax_rate_percent: taxRatePercent,
        rate_bp: rateBp,
        gstin: ledger.gstin ?? null,
        state: ledger.state ?? null,
        state_code: ledger.state_code ?? null,
        city: ledger.city ?? null,
        pincode: ledger.pincode ?? null,
        pan: ledger.pan ?? null,
        address: ledger.address ?? null,
        phone: ledger.phone ?? null,
        email: ledger.email ?? null,
        credit_period_days: Math.round(ledger.credit_period_days || 0),
        credit_limit_paise: Math.round(ledger.credit_limit_paise || 0),
        bank_account_no: ledger.bank_account_no ?? null,
        bank_ifsc: ledger.bank_ifsc ?? null,
        bank_name: ledger.bank_name ?? null,
        bank_branch: ledger.bank_branch ?? null,
        fs_line_override: ledger.fs_line_override ?? null,
        maturity: ledger.maturity ?? 'NA',
        msme_status: ledger.msme_status ?? 'NONE',
        udyam_no: ledger.udyam_no ?? null,
        partner_id: ledger.partner_id ?? null,
        partner_role: ledger.partner_role ?? 'NONE',
        is_reserved: ledger.is_reserved ? 1 : 0,
        is_active: ledger.is_active !== undefined ? ledger.is_active : 1
      });

      return getLedgerByIdQuery(db, ledger.id)!;
    },
    loadAfter: (res) => res
  });
}

export function updateLedgerQuery(
  db: SqliteDatabase,
  ledger: Partial<LedgerRecord> & { id: string; confirmWithVouchers?: boolean }
): LedgerRecord {
  const existing = getLedgerByIdQuery(db, ledger.id);
  if (!existing) {
    throw new Error(`Ledger with id ${ledger.id} not found`);
  }

  // Check opening balance modification when vouchers exist
  if (
    ledger.opening_balance_paise !== undefined &&
    Math.round(ledger.opening_balance_paise) !== existing.opening_balance_paise
  ) {
    const vCount = getLedgerVoucherCountQuery(db, ledger.id);
    if (vCount > 0 && ledger.confirmWithVouchers === false) {
      throw new Error(`Cannot modify opening balance: ledger has ${vCount} posted voucher(s). Please confirm alteration.`);
    }
  }

  return withAudit({
    db,
    entityType: 'ledger',
    entityId: ledger.id,
    action: 'ALTER',
    loadBefore: () => existing,
    operation: () => {
      const updated: LedgerRecord = { ...existing, ...ledger, updated_at: new Date().toISOString() };
      const stmt = db.prepare(`
        UPDATE ledgers SET
          name = @name, local_name = @local_name, alias = @alias, group_id = @group_id,
          opening_balance_paise = @opening_balance_paise, opening_balance_type = @opening_balance_type,
          is_bank_or_cash = @is_bank_or_cash, is_tax_ledger = @is_tax_ledger,
          tax_rate_percent = @tax_rate_percent, rate_bp = @rate_bp, gstin = @gstin, state = @state,
          state_code = @state_code, city = @city, pincode = @pincode, pan = @pan, address = @address, phone = @phone,
          email = @email, credit_period_days = @credit_period_days,
          credit_limit_paise = @credit_limit_paise, bank_account_no = @bank_account_no,
          bank_ifsc = @bank_ifsc, bank_name = @bank_name, bank_branch = @bank_branch,
          fs_line_override = @fs_line_override, maturity = @maturity,
          msme_status = @msme_status, udyam_no = @udyam_no, partner_id = @partner_id,
          partner_role = @partner_role, is_reserved = @is_reserved, is_active = @is_active,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = @id
      `);

      const rateBp = updated.rate_bp !== undefined
        ? updated.rate_bp
        : (updated.tax_rate_percent || 0) * 100;
      const taxRatePercent = updated.tax_rate_percent !== undefined
        ? updated.tax_rate_percent
        : Math.round(rateBp / 100);

      stmt.run({
        id: updated.id,
        name: updated.name,
        local_name: updated.local_name ?? null,
        alias: updated.alias ?? null,
        group_id: updated.group_id,
        opening_balance_paise: Math.round(updated.opening_balance_paise || 0),
        opening_balance_type: updated.opening_balance_type || 'Dr',
        is_bank_or_cash: updated.is_bank_or_cash ? 1 : 0,
        is_tax_ledger: updated.is_tax_ledger ? 1 : 0,
        tax_rate_percent: taxRatePercent,
        rate_bp: rateBp,
        gstin: updated.gstin ?? null,
        state: updated.state ?? null,
        state_code: updated.state_code ?? null,
        city: updated.city ?? null,
        pincode: updated.pincode ?? null,
        pan: updated.pan ?? null,
        address: updated.address ?? null,
        phone: updated.phone ?? null,
        email: updated.email ?? null,
        credit_period_days: Math.round(updated.credit_period_days || 0),
        credit_limit_paise: Math.round(updated.credit_limit_paise || 0),
        bank_account_no: updated.bank_account_no ?? null,
        bank_ifsc: updated.bank_ifsc ?? null,
        bank_name: updated.bank_name ?? null,
        bank_branch: updated.bank_branch ?? null,
        fs_line_override: updated.fs_line_override ?? null,
        maturity: updated.maturity ?? 'NA',
        msme_status: updated.msme_status ?? 'NONE',
        udyam_no: updated.udyam_no ?? null,
        partner_id: updated.partner_id ?? null,
        partner_role: updated.partner_role ?? 'NONE',
        is_reserved: updated.is_reserved ? 1 : 0,
        is_active: updated.is_active !== undefined ? updated.is_active : 1
      });

      return getLedgerByIdQuery(db, ledger.id)!;
    },
    loadAfter: (res) => res
  });
}

export function deleteLedgerQuery(db: SqliteDatabase, id: string): boolean {
  const existing = getLedgerByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Ledger with id ${id} not found.`);
  }

  if (existing.is_reserved === 1) {
    throw new Error('Reserved system ledger cannot be deleted.');
  }

  const vCount = getLedgerVoucherCountQuery(db, id);
  if (vCount > 0) {
    throw new Error(`Cannot delete ledger that contains posted vouchers (found ${vCount} entries).`);
  }

  const billRefs = (
    db.prepare('SELECT count(*) as count FROM bill_references WHERE ledger_id = ?').get(id) as { count: number }
  ).count;
  if (billRefs > 0) {
    throw new Error('Cannot delete ledger that contains bill references.');
  }

  return withAudit({
    db,
    entityType: 'ledger',
    entityId: id,
    action: 'DELETE',
    loadBefore: () => existing,
    operation: () => {
      db.prepare('DELETE FROM ledgers WHERE id = ?').run(id);
      return true;
    },
    loadAfter: () => null,
    context: { reason: `Deleted ledger: ${existing.name}` }
  });
}
