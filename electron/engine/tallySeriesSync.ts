import type { SqliteDatabase } from '../db/types';
import { getFinancialYearCode } from './voucherSeriesFormatter';

export interface SeriesSyncResult {
  voucherType: string;
  detectedStyle: 'plain' | 'prefixed';
  prefix: string;
  highestNo: number;
  nextPreview: string;
}

/** Parses a voucher number like "1578", "INV/25-26/0042", or "PUR-009" into prefix + numeric tail. */
export function parseVoucherNumberPattern(raw: string): { prefix: string; width: number; num: number; hasFy: boolean } | null {
  const s = (raw || '').trim();
  if (!s) return null;
  const m = /^(.*?)(\d+)$/.exec(s);
  if (!m) return null;
  const num = Number(m[2]);
  if (!Number.isFinite(num) || num <= 0) return null;
  let head = m[1] || '';
  const fyMatch = /(.*?)(\d{2}-\d{2})\/$/.exec(head);
  const hasFy = Boolean(fyMatch);
  if (fyMatch) head = fyMatch[1] || '';
  const width = head === '' ? 0 : m[2].length;
  return { prefix: head, width, num, hasFy };
}

/** Syncs voucher_series counters & format from imported Tally vouchers so numbering continues seamlessly. */
export function syncVoucherSeriesFromImportedVouchers(db: SqliteDatabase): SeriesSyncResult[] {
  const types = db
    .prepare('SELECT DISTINCT voucher_type FROM vouchers WHERE is_cancelled = 0')
    .all() as Array<{ voucher_type: string }>;
  const results: SeriesSyncResult[] = [];

  for (const { voucher_type } of types) {
    const rows = db
      .prepare('SELECT voucher_number, date FROM vouchers WHERE voucher_type = ? AND is_cancelled = 0 ORDER BY date DESC, rowid DESC LIMIT 250')
      .all(voucher_type) as Array<{ voucher_number: string; date: string }>;

    let bestNum = 0;
    let bestPattern: ReturnType<typeof parseVoucherNumberPattern> = null;
    let latestDate = '';
    for (const r of rows) {
      const p = parseVoucherNumberPattern(r.voucher_number);
      if (p && p.num > bestNum) {
        bestNum = p.num;
        bestPattern = p;
        latestDate = r.date;
      }
    }
    if (!bestPattern || bestNum <= 0) continue;

    const existing = db
      .prepare('SELECT id, current_no FROM voucher_series WHERE voucher_type = ? AND is_default = 1 LIMIT 1')
      .get(voucher_type) as { id: string; current_no: number } | undefined;
    const seriesId = existing?.id || `ser_${voucher_type.toLowerCase().replace(/\s+/g, '_')}_default`;
    const isPlain = bestPattern.prefix === '' && !bestPattern.hasFy;
    const restart = isPlain ? 'never' : 'yearly';
    const fyCode = latestDate ? getFinancialYearCode(latestDate) : '';

    if (existing) {
      db.prepare(
        `UPDATE voucher_series
         SET prefix = ?, width = ?, current_no = MAX(current_no, ?), restart = ?, last_fy_code = COALESCE(NULLIF(?, ''), last_fy_code)
         WHERE id = ?`
      ).run(bestPattern.prefix, bestPattern.width, bestNum, restart, fyCode, existing.id);
    } else {
      db.prepare(
        `INSERT OR IGNORE INTO voucher_series (id, voucher_type, name, prefix, suffix, start_no, current_no, width, method, restart, last_fy_code, is_default)
         VALUES (?, ?, ?, ?, '', 1, ?, ?, 'auto', ?, ?, 1)`
      ).run(seriesId, voucher_type, `Default ${voucher_type}`, bestPattern.prefix, bestNum, bestPattern.width, restart, fyCode || null);
    }

    const nextSeq = bestNum + 1;
    const nextStr = isPlain
      ? String(nextSeq)
      : `${bestPattern.prefix}${fyCode && bestPattern.hasFy ? `${fyCode}/` : ''}${String(nextSeq).padStart(bestPattern.width || 4, '0')}`;
    results.push({
      voucherType: voucher_type,
      detectedStyle: isPlain ? 'plain' : 'prefixed',
      prefix: bestPattern.prefix,
      highestNo: bestNum,
      nextPreview: nextStr
    });
  }
  return results;
}

/** Switches a voucher series between continuing previous numbering and starting a fresh New-FY series. */
export function switchVoucherSeriesMode(
  db: SqliteDatabase,
  opts: { voucherType: string; mode: 'continue_previous' | 'new_fy_series'; newFyDate?: string; customPrefix?: string }
): void {
  const series = db
    .prepare('SELECT id, prefix FROM voucher_series WHERE voucher_type = ? AND is_default = 1 LIMIT 1')
    .get(opts.voucherType) as { id: string; prefix: string } | undefined;
  if (!series) return;
  if (opts.mode === 'continue_previous') {
    db.prepare("UPDATE voucher_series SET restart = 'never' WHERE id = ?").run(series.id);
  } else {
    const defaultPrefix = opts.customPrefix ?? (opts.voucherType === 'Sales' ? 'INV/' : `${opts.voucherType.slice(0, 3).toUpperCase()}/`);
    const fyCode = opts.newFyDate ? getFinancialYearCode(opts.newFyDate) : '';
    db.prepare(
      "UPDATE voucher_series SET prefix = ?, width = 4, current_no = 0, start_no = 1, restart = 'yearly', last_fy_code = ? WHERE id = ?"
    ).run(defaultPrefix, fyCode || null, series.id);
  }
}
