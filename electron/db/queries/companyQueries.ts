import type { SqliteDatabase, CompanySettingsRecord } from '../types';

export function getCompanySettingsQuery(db: SqliteDatabase): CompanySettingsRecord | null {
  const row = db.prepare('SELECT * FROM settings LIMIT 1').get() as CompanySettingsRecord | undefined;
  return row || null;
}

export function saveCompanySettingsQuery(
  db: SqliteDatabase,
  settings: CompanySettingsRecord
): CompanySettingsRecord {
  const stmt = db.prepare(`
    INSERT INTO settings (
      id, company_name, trade_name, gstin, state, state_code, city, pincode, pan_number,
      address, phone, email, financial_year_start, financial_year_end,
      books_beginning_from, base_currency_symbol, updated_at
    ) VALUES (
      @id, @company_name, @trade_name, @gstin, @state, @state_code, @city, @pincode, @pan_number,
      @address, @phone, @email, @financial_year_start, @financial_year_end,
      @books_beginning_from, @base_currency_symbol, CURRENT_TIMESTAMP
    )
    ON CONFLICT(id) DO UPDATE SET
      company_name = excluded.company_name,
      trade_name = excluded.trade_name,
      gstin = excluded.gstin,
      state = excluded.state,
      state_code = excluded.state_code,
      city = excluded.city,
      pincode = excluded.pincode,
      pan_number = excluded.pan_number,
      address = excluded.address,
      phone = excluded.phone,
      email = excluded.email,
      financial_year_start = excluded.financial_year_start,
      financial_year_end = excluded.financial_year_end,
      books_beginning_from = excluded.books_beginning_from,
      base_currency_symbol = excluded.base_currency_symbol,
      updated_at = CURRENT_TIMESTAMP
  `);

  stmt.run({
    id: settings.id || 'current',
    company_name: settings.company_name,
    trade_name: settings.trade_name ?? null,
    gstin: settings.gstin ?? null,
    state: settings.state,
    state_code: settings.state_code,
    city: settings.city ?? null,
    pincode: settings.pincode ?? null,
    pan_number: settings.pan_number ?? null,
    address: settings.address ?? null,
    phone: settings.phone ?? null,
    email: settings.email ?? null,
    financial_year_start: settings.financial_year_start,
    financial_year_end: settings.financial_year_end,
    books_beginning_from: settings.books_beginning_from,
    base_currency_symbol: settings.base_currency_symbol || '₹'
  });

  return getCompanySettingsQuery(db)!;
}

export function saveInventoryPolicyQuery(
  db: SqliteDatabase,
  policy: { defaultValuationMethod?: string; negativeStockMode?: string }
): CompanySettingsRecord {
  const existing = getCompanySettingsQuery(db);
  if (!existing) {
    throw new Error('Company settings record not found.');
  }
  const nextMethod = policy.defaultValuationMethod || existing.default_valuation_method || 'FIFO';
  const nextNeg = policy.negativeStockMode || existing.negative_stock_mode || 'WARN';
  db.prepare(
    `UPDATE settings
     SET default_valuation_method = ?, negative_stock_mode = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(nextMethod, nextNeg, existing.id);
  return getCompanySettingsQuery(db)!;
}
