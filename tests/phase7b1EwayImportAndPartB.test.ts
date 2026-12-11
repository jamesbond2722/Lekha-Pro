/**
 * LekhaPro: Phase 7B-1 — E-Way Portal Result Import (Full, Partial, Wrong Company,
 * Duplicates, Corrupt/Empty Files), Part-B Vehicle Update JSON/Validation/History,
 * Migration 057 & Backup/Restore Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { importEwayPortalResult } from '../electron/engine/gst/ewayResultImporter';
import { generateEwayPartBUpdate, listEwayPartBHistory, validateEwayPartBJson } from '../electron/engine/gst/ewayPartBEngine';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';

const KA_GSTIN = '29AABCU9603R1ZM';
const OTHER_GSTIN = '27AAPFU0939F1ZV';

describe('Phase 7B-1: E-Way Result Import & Part-B Vehicle Updates', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p7b1_'));
    dbPath = path.join(tempDir, 'Test7B1.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`UPDATE settings SET company_name = ?, gstin = ?, state_code = ?`)
      .run('Challakere Iron Works', KA_GSTIN, '29');

    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, vehicle_number, is_cancelled)
      VALUES
        ('v_1', 'vtype_sales', 'Sales', 'INV-001', '2026-12-11', 11800000, 'KA16AB1111', 0),
        ('v_2', 'vtype_sales', 'Sales', 'INV-002', '2026-12-11', 11800000, 'KA16AB2222', 0)
    `).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('imports full and partial success results, handles duplicates, wrong company GSTIN, and maps errors', () => {
    const payload = JSON.stringify([
      {
        docNo: 'INV-001',
        docDate: '11/12/2026',
        userGstin: KA_GSTIN,
        ewayBillNo: '181000123456',
        ewayBillDate: '11/12/2026 10:30:00 AM',
        validUpto: '13/12/2026 11:59:00 PM'
      },
      {
        docNo: 'INV-001',
        docDate: '11/12/2026',
        userGstin: KA_GSTIN,
        ewayBillNo: '181000123456'
      },
      {
        docNo: 'INV-002',
        docDate: '11/12/2026',
        userGstin: KA_GSTIN,
        status: 'FAILED',
        errorCode: '214',
        errorMessage: 'Invalid Vehicle Number'
      },
      {
        docNo: 'INV-999',
        docDate: '11/12/2026',
        userGstin: OTHER_GSTIN,
        ewayBillNo: '181000999999'
      }
    ]);

    const res = importEwayPortalResult(db, { content: payload, fileName: 'ewb_result.json' });
    expect(res.importedActiveCount).toBe(1);
    expect(res.duplicateCount).toBe(1);
    expect(res.rejectedProblemCount).toBe(1);
    expect(res.wrongCompanyCount).toBe(1);

    const v1 = db.prepare('SELECT eway_bill_no, eway_valid_upto, eway_status FROM vouchers WHERE id = ?').get('v_1') as any;
    expect(v1.eway_bill_no).toBe('181000123456');
    expect(v1.eway_valid_upto).toBe('2026-12-13T23:59:00+05:30');
    expect(v1.eway_status).toBe('ACTIVE');

    const v2 = db.prepare('SELECT eway_status, eway_problem_code, eway_problem_msg FROM vouchers WHERE id = ?').get('v_2') as any;
    expect(v2.eway_status).toBe('PROBLEMS');
    expect(v2.eway_problem_code).toBe('214');
    expect(v2.eway_problem_msg).toContain('Invalid vehicle number format');
  });

  it('rejects empty and corrupt portal result files with plain-English errors', () => {
    expect(() => importEwayPortalResult(db, { content: '   ', fileName: 'empty.json' })).toThrow(/empty/i);
    expect(() => importEwayPortalResult(db, { content: '{bad json', fileName: 'corrupt.json' })).toThrow(/corrupt json/i);
  });

  it('validates and generates Part-B vehicle update JSON, updates voucher, logs history & survives backup/restore', async () => {
    db.prepare(`UPDATE vouchers SET eway_bill_no = '181000123456', eway_status = 'ACTIVE' WHERE id = 'v_1'`).run();

    // Invalid Part-B payload rejected
    const badCheck = validateEwayPartBJson({ ewbNo: '123', vehicleNo: 'BAD', fromPlace: '', fromState: 0, reasonCode: '9', transMode: '1' });
    expect(badCheck.valid).toBe(false);
    expect(badCheck.errors.length).toBeGreaterThanOrEqual(4);

    // Valid Part-B update
    const upd = generateEwayPartBUpdate(db, {
      voucherId: 'v_1',
      newVehicleNo: 'KA 16 CD 9876',
      vehicleType: 'R',
      fromPlace: 'Chitradurga',
      fromState: 29,
      reasonCode: '1',
      reasonRem: 'Axle breakdown',
      transMode: '1'
    });
    expect(upd.json.vehicleNo).toBe('KA16CD9876');
    expect(upd.json.fromPlace).toBe('Chitradurga');
    expect(validateEwayPartBJson(upd.json).valid).toBe(true);

    const hist = listEwayPartBHistory(db, 'v_1');
    expect(hist.length).toBe(1);
    expect(hist[0].oldVehicleNo).toBe('KA16AB1111');
    expect(hist[0].newVehicleNo).toBe('KA16CD9876');

    // Backup & Restore preserves eway_part_b_updates
    const bakDir = path.join(tempDir, 'backups');
    const bak = await createCompanyBackup(db, { companyFilePath: dbPath, destinationDir: bakDir, companyName: 'TestCo' });
    const restorePath = path.join(tempDir, 'Restored7B1.lekha');
    restoreCompanyBackup(bak.backupFilePath, restorePath);
    const restoredDb = new Database(restorePath) as unknown as SqliteDatabase;
    try {
      expect(listEwayPartBHistory(restoredDb, 'v_1').length).toBe(1);
    } finally {
      restoredDb.close();
    }
  });
});
