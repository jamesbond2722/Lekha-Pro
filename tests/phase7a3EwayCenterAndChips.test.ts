/**
 * LekhaPro: Phase 7A-3 — E-Way Bill Center Queue, Per-State Thresholds,
 * Bulk Export Splitting & Schema Validation, Export History, Manual Mark,
 * Cancelled Exclusion, Backup/Restore & Shortcut Clash Check Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { saveVoucherEwayTransport } from '../electron/engine/gst/ewayAndEinvoiceEngine';
import {
  bulkExportEwayCenter,
  listEwayCenterItems,
  listEwayExportHistory,
  markEwayManualGenerated,
  markEwayProblemStatus,
  redownloadEwayExport
} from '../electron/engine/gst/ewayCenterEngine';
import { validateEwayBillJson } from '../electron/engine/gst/ewayJsonValidator';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';

const KA_GSTIN = '29AABCU9603R1ZM';
const MH_GSTIN = '27AAPFU0939F1ZV';
const AP_GSTIN = '37AAACA1234A1Z5';

function seedInvoice(db: SqliteDatabase, opts: {
  id: string;
  no: string;
  partyId: string;
  isInter: number;
  totalPaise: number;
  taxablePaise: number;
  igstPaise?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  isCancelled?: number;
  distanceKm?: number | null;
  vehicleNo?: string | null;
}) {
  db.prepare(`
    INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, is_interstate, subtotal_paise, cgst_paise, sgst_paise, igst_paise, round_off_paise, total_paise, is_cancelled)
    VALUES (?, 'vtype_sales', 'Sales', ?, '2026-12-11', ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    opts.id, opts.no, opts.partyId, opts.isInter, opts.taxablePaise,
    opts.cgstPaise || 0, opts.sgstPaise || 0, opts.igstPaise || 0, opts.totalPaise, opts.isCancelled || 0
  );
  db.prepare(`
    INSERT INTO voucher_gst_lines (id, voucher_id, line_no, hsn, supply_type, taxable_paise, rate_bp, cgst_paise, sgst_paise, igst_paise, cess_paise)
    VALUES (?, ?, 1, '730890', 'B2B', ?, 1800, ?, ?, ?, 0)
  `).run(`vgl_${opts.id}`, opts.id, opts.taxablePaise, opts.cgstPaise || 0, opts.sgstPaise || 0, opts.igstPaise || 0);

  if (opts.distanceKm && opts.vehicleNo) {
    saveVoucherEwayTransport(db, {
      voucherId: opts.id,
      transportMode: '1',
      distanceKm: opts.distanceKm,
      vehicleNumber: opts.vehicleNo,
      vehicleType: 'R'
    });
  }
}

describe('Phase 7A-3: E-Way Bill Center, Bulk Export, History, Tabs & Backup/Restore', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p7a3_'));
    dbPath = path.join(tempDir, 'Test7A3.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`UPDATE settings SET company_name = ?, gstin = ?, address = ?, city = ?, pincode = ?, state_code = ?`)
      .run('Challakere Iron Works', KA_GSTIN, 'Industrial Area 1', 'Challakere', '577522', '29');

    db.prepare(`INSERT INTO ledgers (id, name, group_id, gstin, address, city, pincode, state_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run('led_ka', 'Bengaluru Buyers', 'grp_debtors', KA_GSTIN, 'Peenya Phase 2', 'Bengaluru', '560058', '29');
    db.prepare(`INSERT INTO ledgers (id, name, group_id, gstin, address, city, pincode, state_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run('led_mh', 'Pune Infra Ltd', 'grp_debtors', MH_GSTIN, 'MIDC Bhosari', 'Pune', '411026', '27');
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('registers Alt+W shortcut without any registry conflicts', () => {
    expect(detectShortcutConflicts()).toEqual([]);
  });

  it('uses per-state thresholds to drive To Generate list and excludes cancelled vouchers', () => {
    // Intra-state KA Rs 75,000 <= Rs 1,00,000 KA limit -> excluded from To Generate
    seedInvoice(db, { id: 'v_ka_small', no: 'INV-01', partyId: 'led_ka', isInter: 0, taxablePaise: 6_355_932, cgstPaise: 572_034, sgstPaise: 572_034, totalPaise: 7_500_000, distanceKm: 200, vehicleNo: 'KA16AB1234' });
    // Inter-state MH Rs 75,000 > Rs 50,000 inter-state limit -> included
    seedInvoice(db, { id: 'v_mh_req', no: 'INV-02', partyId: 'led_mh', isInter: 1, taxablePaise: 6_355_932, igstPaise: 1_144_068, totalPaise: 7_500_000, distanceKm: 620, vehicleNo: 'KA16AB1234' });
    // Cancelled inter-state Rs 2,00,000 -> excluded
    seedInvoice(db, { id: 'v_canc', no: 'INV-03', partyId: 'led_mh', isInter: 1, taxablePaise: 16_949_152, igstPaise: 3_050_848, totalPaise: 20_000_000, isCancelled: 1 });

    const items = listEwayCenterItems(db);
    expect(items.map((i) => i.voucherId)).toEqual(['v_mh_req']);
    expect(items[0].tab).toBe('to_generate');
    expect(items[0].readiness.ready).toBe(true);
  });

  it('bulk-exports multiple bills split by limit, passes NIC validator, saves history & preserves across backup/restore', async () => {
    seedInvoice(db, { id: 'v_1', no: 'INV-101', partyId: 'led_mh', isInter: 1, taxablePaise: 10_000_000, igstPaise: 1_800_000, totalPaise: 11_800_000, distanceKm: 500, vehicleNo: 'KA16AB1001' });
    seedInvoice(db, { id: 'v_2', no: 'INV-102', partyId: 'led_mh', isInter: 1, taxablePaise: 10_000_000, igstPaise: 1_800_000, totalPaise: 11_800_000, distanceKm: 550, vehicleNo: 'KA16AB1002' });

    const bulk = bulkExportEwayCenter(db, { voucherIds: ['v_1', 'v_2'], maxBillsOverride: 1 });
    expect(bulk.exportedCount).toBe(2);
    expect(bulk.files.length).toBe(2);
    for (const f of bulk.files) {
      const parsed = JSON.parse(f.jsonText);
      expect(validateEwayBillJson(parsed).valid).toBe(true);
    }

    const hist = listEwayExportHistory(db);
    expect(hist.length).toBe(2);
    const redown = redownloadEwayExport(db, hist[0].id);
    expect(validateEwayBillJson(JSON.parse(redown.jsonText)).valid).toBe(true);

    // Manual mark generated -> Active / Expiring soon / Expired tabs
    markEwayManualGenerated(db, { voucherId: 'v_1', ewayBillNo: '123456789012', ewayBillDate: '2026-12-11', ewayValidUpto: '2026-12-12T06:00:00+05:30' });
    markEwayProblemStatus(db, { voucherId: 'v_2', problemMsg: 'Transporter pending' });

    const afterSoon = listEwayCenterItems(db, { asOfIso: '2026-12-11T18:00:00+05:30' });
    expect(afterSoon.find((r) => r.voucherId === 'v_1')?.tab).toBe('expiring_soon');
    expect(afterSoon.find((r) => r.voucherId === 'v_2')?.tab).toBe('problems');

    const afterExpired = listEwayCenterItems(db, { asOfIso: '2026-12-13T10:00:00+05:30' });
    expect(afterExpired.find((r) => r.voucherId === 'v_1')?.tab).toBe('expired');

    // Backup & Restore preserves eway_export_history and eway_valid_upto
    const bakDir = path.join(tempDir, 'backups');
    const bak = await createCompanyBackup(db, { companyFilePath: dbPath, destinationDir: bakDir, companyName: 'TestCo' });
    const restorePath = path.join(tempDir, 'Restored.lekha');
    restoreCompanyBackup(bak.backupFilePath, restorePath);
    const restoredDb = new Database(restorePath) as unknown as SqliteDatabase;
    try {
      expect(listEwayExportHistory(restoredDb).length).toBe(2);
      const v1 = restoredDb.prepare('SELECT eway_bill_no, eway_valid_upto FROM vouchers WHERE id = ?').get('v_1') as any;
      expect(v1.eway_bill_no).toBe('123456789012');
      expect(v1.eway_valid_upto).toBe('2026-12-12T06:00:00+05:30');
    } finally {
      restoredDb.close();
    }
  });
});
