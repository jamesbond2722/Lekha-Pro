/**
 * LekhaPro: Phase 7B-2 — IST Expiry Maths Across Midnight/Timezones,
 * E-Way Center Tab Membership & Dashboard Widget States Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  computeEwayValidityUptoIst,
  evaluateEwayExpiryStatus,
  summarizeDashboardEwayAlerts
} from '../src/shared/ewayExpiryTracker';
import { listEwayCenterItems } from '../electron/engine/gst/ewayCenterEngine';

describe('Phase 7B-2: E-Way IST Expiry Maths, Tab Membership & Dashboard Widget States', () => {
  it('computes Rule 138(10) validity accurately for normal and ODC cargo across UTC/IST midnight', () => {
    // 2026-12-11T19:00:00Z is 2026-12-12 00:30:00 IST -> Day 0 is Dec 12 IST.
    // 180 km normal (1 day) -> expires Dec 13 23:59:59 IST.
    expect(
      computeEwayValidityUptoIst({ generatedAtIso: '2026-12-11T19:00:00.000Z', distanceKm: 180, cargoType: 'normal' })
    ).toBe('2026-12-13T23:59:59+05:30');

    // 450 km normal -> ceil(450/200) = 3 days from Dec 11 IST -> Dec 14 23:59:59 IST.
    expect(
      computeEwayValidityUptoIst({ generatedAtIso: '2026-12-11T10:00:00+05:30', distanceKm: 450, cargoType: 'normal' })
    ).toBe('2026-12-14T23:59:59+05:30');

    // 25 km ODC -> ceil(25/20) = 2 days from Dec 11 IST -> Dec 13 23:59:59 IST.
    expect(
      computeEwayValidityUptoIst({ generatedAtIso: '2026-12-11T10:00:00+05:30', distanceKm: 25, cargoType: 'odc' })
    ).toBe('2026-12-13T23:59:59+05:30');
  });

  it('produces accurate IST reminder labels across timezone offsets', () => {
    // Valid upto Dec 12 23:59:59 IST; check at Dec 12 13:00:00 UTC = Dec 12 18:30:00 IST -> 5 hours left
    const soon = evaluateEwayExpiryStatus({
      validUptoIso: '2026-12-12T23:59:59+05:30',
      nowIso: '2026-12-12T13:00:00.000Z'
    });
    expect(soon.status).toBe('EXPIRING_SOON');
    expect(soon.hoursRemaining).toBe(5);
    expect(soon.reminderLabel).toBe('Expiring in 5 hours');

    // Check at Dec 12 21:00:00 UTC = Dec 13 02:30:00 IST -> expired 2 hours ago
    const expired = evaluateEwayExpiryStatus({
      validUptoIso: '2026-12-12T23:59:59+05:30',
      nowIso: '2026-12-12T21:00:00.000Z'
    });
    expect(expired.status).toBe('EXPIRED');
    expect(expired.reminderLabel).toContain('Expired');
  });

  it('summarizes dashboard widget states (none, soon, expired) and ignores cancelled vouchers', () => {
    const now = '2026-12-12T12:00:00+05:30';

    const noneState = summarizeDashboardEwayAlerts(
      [{ id: 'v1', voucherNumber: 'INV-1', ewayBillNo: '111111111111', ewayValidUpto: '2026-12-15T23:59:59+05:30' }],
      now
    );
    expect(noneState.widgetState).toBe('none');
    expect(noneState.activeCount).toBe(1);

    const soonState = summarizeDashboardEwayAlerts(
      [{ id: 'v2', voucherNumber: 'INV-2', ewayBillNo: '222222222222', ewayValidUpto: '2026-12-12T23:59:59+05:30' }],
      now
    );
    expect(soonState.widgetState).toBe('soon');
    expect(soonState.expiringSoonCount).toBe(1);

    const expiredState = summarizeDashboardEwayAlerts(
      [
        { id: 'v3', voucherNumber: 'INV-3', ewayBillNo: '333333333333', ewayValidUpto: '2026-12-11T23:59:59+05:30' },
        { id: 'v4', voucherNumber: 'INV-4', ewayBillNo: '444444444444', ewayValidUpto: '2026-12-10T23:59:59+05:30', isCancelled: true }
      ],
      now
    );
    expect(expiredState.widgetState).toBe('expired');
    expect(expiredState.expiredCount).toBe(1);
  });

  describe('SQLite E-Way Center Tab Membership via Rule 138(10) Fallback', () => {
    let tempDir: string;
    let dbPath: string;
    let db: SqliteDatabase;

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p7b2_'));
      dbPath = path.join(tempDir, 'Test7B2.lekha');
      db = new Database(dbPath) as unknown as SqliteDatabase;
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
      db.prepare(`UPDATE settings SET company_name = 'Test Co', gstin = '29AABCU9603R1ZM', state_code = '29'`).run();
    });

    afterEach(() => {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('classifies active, expiring_soon, and expired tabs using IST validity calculation', () => {
      db.prepare(`
        INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, distance_km, vehicle_type, eway_bill_no, eway_bill_date, eway_status, is_cancelled)
        VALUES
          ('v_act', 'vtype_sales', 'Sales', 'INV-A', '2026-12-11', 12000000, 600, 'R', '100000000001', '2026-12-11', 'ACTIVE', 0),
          ('v_soon', 'vtype_sales', 'Sales', 'INV-S', '2026-12-11', 12000000, 150, 'R', '100000000002', '2026-12-11', 'ACTIVE', 0),
          ('v_exp', 'vtype_sales', 'Sales', 'INV-E', '2026-12-09', 12000000, 150, 'R', '100000000003', '2026-12-09', 'ACTIVE', 0)
      `).run();

      const rows = listEwayCenterItems(db, { asOfIso: '2026-12-12T10:00:00+05:30' });
      expect(rows.find((r) => r.voucherId === 'v_act')?.tab).toBe('active');
      expect(rows.find((r) => r.voucherId === 'v_soon')?.tab).toBe('expiring_soon');
      expect(rows.find((r) => r.voucherId === 'v_soon')?.expiryReminderLabel).toBe('Expiring in 13 hours');
      expect(rows.find((r) => r.voucherId === 'v_exp')?.tab).toBe('expired');
    });
  });
});
