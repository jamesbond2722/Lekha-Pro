import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { closeCompanyDatabase, getCompanyDb, openCompanyDatabase } from '../electron/db/dbManager';
import { seedVoucherTypeMatrix } from '../electron/engine/vouchers/voucherMatrix';
import { parseVoucherNumberPattern, switchVoucherSeriesMode, syncVoucherSeriesFromImportedVouchers } from '../electron/engine/tallySeriesSync';
import { formatVoucherNumber } from '../electron/engine/voucherSeriesFormatter';

describe('Phase 8: Smart Voucher Series Sync & FY Switch', () => {
  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-phase8-'));
  const dbPath = path.join(testDir, 'series.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  afterAll(() => {
    closeCompanyDatabase();
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('detects plain numeric Tally numbers (1578 -> 1579) and supports switching to New-FY series (INV/26-27/0001)', () => {
    expect(parseVoucherNumberPattern('1578')).toEqual({ prefix: '', width: 0, num: 1578, hasFy: false });
    expect(parseVoucherNumberPattern('INV/25-26/0042')).toEqual({ prefix: 'INV/', width: 4, num: 42, hasFy: true });

    openCompanyDatabase(dbPath, migrationsDir);
    const db = getCompanyDb();
    seedVoucherTypeMatrix(db);
    db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled) VALUES ('v1', 'vtype_sales', 'Sales', '1578', '2026-03-25', 10000, 0)`).run();

    const synced = syncVoucherSeriesFromImportedVouchers(db);
    expect(synced.find((s) => s.voucherType === 'Sales')?.nextPreview).toBe('1579');

    const ser = db.prepare("SELECT * FROM voucher_series WHERE voucher_type = 'Sales' AND is_default = 1").get() as any;
    expect(formatVoucherNumber(ser, 1579, '2026-04-01')).toBe('1579');

    switchVoucherSeriesMode(db, { voucherType: 'Sales', mode: 'new_fy_series', newFyDate: '2026-04-01' });
    const ser2 = db.prepare("SELECT * FROM voucher_series WHERE voucher_type = 'Sales' AND is_default = 1").get() as any;
    expect(formatVoucherNumber(ser2, 1, '2026-04-01')).toBe('INV/26-27/0001');
  });
});
