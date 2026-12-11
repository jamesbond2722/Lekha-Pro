import type { SqliteDatabase } from '../types';

export interface RecurringVoucherRecord {
  id: string;
  name: string;
  template_json: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  next_date: string;
  auto_post: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface VoucherAttachmentRecord {
  id: string;
  voucher_id: string;
  file_name: string;
  stored_path: string;
  sha256?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurrencyRecord {
  id: string;
  symbol: string;
  code: string;
  formal_name: string;
  decimal_places: number;
  is_base: number;
}

// 1. Recurring Vouchers
export function saveRecurringVoucher(
  db: SqliteDatabase,
  opts: {
    id?: string;
    name: string;
    templateJson: string;
    frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    nextDate: string;
    autoPost?: boolean;
    isActive?: boolean;
  }
): RecurringVoucherRecord {
  const id = opts.id || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO recurring_vouchers (id, name, template_json, frequency, next_date, auto_post, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      template_json = excluded.template_json,
      frequency = excluded.frequency,
      next_date = excluded.next_date,
      auto_post = excluded.auto_post,
      is_active = excluded.is_active,
      updated_at = excluded.updated_at
  `).run(
    id,
    opts.name,
    opts.templateJson,
    opts.frequency,
    opts.nextDate,
    opts.autoPost ? 1 : 0,
    opts.isActive === false ? 0 : 1,
    now,
    now
  );

  return db.prepare(`SELECT * FROM recurring_vouchers WHERE id = ?`).get(id) as RecurringVoucherRecord;
}

export function getRecurringVouchers(
  db: SqliteDatabase,
  dueOnly = false,
  asOnDate = new Date().toISOString().slice(0, 10)
): RecurringVoucherRecord[] {
  if (dueOnly) {
    return db.prepare(`
      SELECT * FROM recurring_vouchers WHERE is_active = 1 AND next_date <= ? ORDER BY next_date ASC
    `).all(asOnDate) as RecurringVoucherRecord[];
  }
  return db.prepare(`SELECT * FROM recurring_vouchers ORDER BY name ASC`).all() as RecurringVoucherRecord[];
}

// 2. Voucher Attachments
export function recordVoucherAttachment(
  db: SqliteDatabase,
  opts: {
    voucherId: string;
    fileName: string;
    storedPath: string;
    sha256?: string;
  }
): VoucherAttachmentRecord {
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO voucher_attachments (id, voucher_id, file_name, stored_path, sha256, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, opts.voucherId, opts.fileName, opts.storedPath, opts.sha256 ?? null, now, now);

  return db.prepare(`SELECT * FROM voucher_attachments WHERE id = ?`).get(id) as VoucherAttachmentRecord;
}

export function getVoucherAttachments(
  db: SqliteDatabase,
  voucherId: string
): VoucherAttachmentRecord[] {
  return db.prepare(`
    SELECT * FROM voucher_attachments WHERE voucher_id = ? ORDER BY created_at ASC
  `).all(voucherId) as VoucherAttachmentRecord[];
}

// 3. Multi-Currency
export function saveCurrency(
  db: SqliteDatabase,
  opts: {
    code: string;
    symbol: string;
    formalName: string;
    decimalPlaces?: number;
    isBase?: boolean;
  }
): CurrencyRecord {
  const id = `curr_${opts.code.toLowerCase()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO currencies (id, symbol, code, formal_name, decimal_places, is_base, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      symbol = excluded.symbol,
      formal_name = excluded.formal_name,
      decimal_places = excluded.decimal_places,
      updated_at = excluded.updated_at
  `).run(
    id,
    opts.symbol,
    opts.code.toUpperCase(),
    opts.formalName,
    opts.decimalPlaces ?? 2,
    opts.isBase ? 1 : 0,
    now,
    now
  );

  return db.prepare(`SELECT * FROM currencies WHERE id = ?`).get(id) as CurrencyRecord;
}

export function setExchangeRate(
  db: SqliteDatabase,
  opts: {
    currencyId: string;
    date: string;
    ratePaise: number; // e.g. 1 USD = 8350 paise (83.50 INR)
  }
): void {
  const id = `fx_${opts.currencyId}_${opts.date}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO exchange_rates (id, currency_id, date, rate_paise, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      rate_paise = excluded.rate_paise,
      updated_at = excluded.updated_at
  `).run(id, opts.currencyId, opts.date, opts.ratePaise, now, now);
}

export function convertToPaise(
  foreignUnits: number,
  exchangeRatePaise: number
): number {
  // ratePaise is the cost of 1 foreign currency unit in paise (e.g. 8350 = 83.50 INR)
  return Math.round(foreignUnits * exchangeRatePaise);
}

export function listCurrenciesWithRates(
  db: SqliteDatabase,
  asOnDate = new Date().toISOString().slice(0, 10)
): Array<CurrencyRecord & { latestRatePaise: number; rateDate?: string | null }> {
  const rows = db.prepare('SELECT * FROM currencies ORDER BY is_base DESC, code ASC').all() as CurrencyRecord[];
  const stmt = db.prepare(`
    SELECT rate_paise, date FROM exchange_rates
    WHERE currency_id = ? AND date <= ?
    ORDER BY date DESC LIMIT 1
  `);
  return rows.map((c) => {
    if (c.is_base) return { ...c, latestRatePaise: 100, rateDate: asOnDate };
    const r = stmt.get(c.id, asOnDate) as { rate_paise: number; date: string } | undefined;
    return {
      ...c,
      latestRatePaise: r?.rate_paise ?? (c.code === 'USD' ? 8400 : c.code === 'EUR' ? 9100 : c.code === 'GBP' ? 10600 : c.code === 'AED' ? 2285 : 100),
      rateDate: r?.date || null
    };
  });
}

export function getForexVouchersSummary(db: SqliteDatabase): Array<{
  id: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  currencyCode: string;
  exchangeRatePaise: number;
  foreignTotalCents: number;
  totalPaise: number;
}> {
  return db.prepare(`
    SELECT id, voucher_number AS voucherNumber, voucher_type AS voucherType, date,
      currency_code AS currencyCode, exchange_rate_paise AS exchangeRatePaise,
      foreign_total_cents AS foreignTotalCents, total_paise AS totalPaise
    FROM vouchers
    WHERE is_cancelled = 0 AND currency_code != 'INR'
    ORDER BY date DESC, created_at DESC
  `).all() as any[];
}
