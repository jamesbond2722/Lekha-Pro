/**
 * LekhaPro: Phase 7A-2 — Transport Validation, Part-A JSON Golden Cases,
 * Validator, E-Invoice EwbDtls Link, IST Dates, Cancelled Blocking & Migration 055 Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  formatEwayDateIst,
  validateEwayDistanceKm,
  validateIndianVehicleNumber,
  validateTransporterId
} from '../src/shared/ewayTransportValidator';
import { checkEwayReadiness } from '../electron/engine/gst/ewayReadinessChecker';
import { buildEwayPartAPayload } from '../electron/engine/gst/ewayPayloadBuilder';
import { validateEwayBillJson } from '../electron/engine/gst/ewayJsonValidator';
import {
  exportSingleEwayJson,
  generateEinvoiceJson,
  saveVoucherEwayTransport
} from '../electron/engine/gst/ewayAndEinvoiceEngine';
import type { EwayPayloadInput } from '../electron/engine/gst/ewayTypes';

const VALID_KA_GSTIN = '29AABCU9603R1ZM';
const VALID_MH_GSTIN = '27AAPFU0939F1ZV';

function makeBaseInput(overrides: Partial<EwayPayloadInput> = {}): EwayPayloadInput {
  return {
    userGstin: VALID_KA_GSTIN,
    supplyType: 'O',
    subSupplyType: '1',
    docType: 'INV',
    docNo: 'INV/26-27/001',
    docDate: '2026-12-11',
    transactionType: 1,
    from: {
      gstin: VALID_KA_GSTIN,
      tradeName: 'Challakere Steel Works',
      address1: 'Industrial Area Phase 1',
      place: 'Challakere',
      pinCode: '577522',
      stateCode: '29',
      actualStateCode: '29'
    },
    to: {
      gstin: VALID_MH_GSTIN,
      tradeName: 'Pune Infra Pvt Ltd',
      address1: 'MIDC Bhosari Sector 7',
      place: 'Pune',
      pinCode: '411026',
      stateCode: '27',
      actualStateCode: '27'
    },
    items: [
      {
        itemNo: 1,
        productName: 'MS Gate Structure',
        hsnCode: '730890',
        qtyMilli: 2500,
        qtyUnit: 'KGS',
        taxablePaise: 10_000_000,
        cgstRateBp: 0,
        sgstRateBp: 0,
        igstRateBp: 1800
      }
    ],
    cgstValuePaise: 0,
    sgstValuePaise: 0,
    igstValuePaise: 1_800_000,
    cessValuePaise: 0,
    otherValuePaise: 0,
    totInvValuePaise: 11_800_000,
    transport: {
      transporterName: 'VRL Logistics',
      transporterId: VALID_KA_GSTIN,
      transportMode: '1',
      distanceKm: 620,
      vehicleNo: 'KA16AB4567',
      vehicleType: 'R'
    },
    ...overrides
  };
}

describe('Phase 7A-2: Transport Validators, Part-A Golden Cases & E-Invoice Link', () => {
  it('validates Indian vehicle formats, transporter IDs, explicit distance (no default), and IST dates', () => {
    expect(validateIndianVehicleNumber('KA 01 AB 1234').valid).toBe(true);
    expect(validateIndianVehicleNumber('22BH1234AA').valid).toBe(true);
    expect(validateIndianVehicleNumber('INVALID').valid).toBe(false);

    expect(validateTransporterId(VALID_KA_GSTIN).valid).toBe(true);
    expect(validateTransporterId('88AABCU9603R1ZM').valid).toBe(true);
    expect(validateTransporterId('12345').valid).toBe(false);

    expect(validateEwayDistanceKm(undefined).valid).toBe(false);
    expect(validateEwayDistanceKm('').valid).toBe(false);
    expect(validateEwayDistanceKm(0).valid).toBe(false);
    expect(validateEwayDistanceKm(4001).valid).toBe(false);
    expect(validateEwayDistanceKm(320).distanceKm).toBe(320);

    // 2026-12-11T19:30:00Z is 2026-12-12 01:00:00 IST -> must be 12/12/2026
    expect(formatEwayDateIst('2026-12-11T19:30:00.000Z')).toBe('12/12/2026');
    expect(formatEwayDateIst('2026-12-11')).toBe('11/12/2026');
  });

  it('builds and validates Part-A golden JSON for Sales, Delivery Challan, Stock Transfer & Job Work', () => {
    const cases: Array<{ name: string; input: EwayPayloadInput; expectedDoc: string; expectedSub: number }> = [
      { name: 'Sales', input: makeBaseInput(), expectedDoc: 'INV', expectedSub: 1 },
      {
        name: 'Delivery Challan',
        input: makeBaseInput({ docType: 'CHL', subSupplyType: '4', docNo: 'DC-009' }),
        expectedDoc: 'CHL',
        expectedSub: 4
      },
      {
        name: 'Stock Transfer',
        input: makeBaseInput({
          docType: 'CHL',
          subSupplyType: '5',
          docNo: 'ST-004',
          to: {
            gstin: VALID_KA_GSTIN,
            tradeName: 'Challakere Yard 2',
            address1: 'NH 150A Bypass',
            place: 'Chitradurga',
            pinCode: '577501',
            stateCode: '29',
            actualStateCode: '29'
          },
          igstValuePaise: 0,
          totInvValuePaise: 10_000_000,
          items: [{ itemNo: 1, productName: 'Steel Sheet', hsnCode: '72107000', qtyMilli: 5000, qtyUnit: 'KGS', taxablePaise: 10_000_000, cgstRateBp: 0, sgstRateBp: 0, igstRateBp: 0 }]
        }),
        expectedDoc: 'CHL',
        expectedSub: 5
      },
      {
        name: 'Job Work',
        input: makeBaseInput({ docType: 'CHL', subSupplyType: '4', docNo: 'JW-011' }),
        expectedDoc: 'CHL',
        expectedSub: 4
      }
    ];

    for (const c of cases) {
      const json = buildEwayPartAPayload(c.input);
      const check = validateEwayBillJson(json);
      expect(check.valid, `${c.name}: ${JSON.stringify(check.errors)}`).toBe(true);
      expect(json.billLists[0].docType).toBe(c.expectedDoc);
      expect(json.billLists[0].subSupplyType).toBe(c.expectedSub);
      expect(json.billLists[0].transDistance).toBe('620');
    }
  });

  it('rejects missing distance, cancelled vouchers, placeholder HSN 9999, and broken JSON variants', () => {
    const noDist = checkEwayReadiness(makeBaseInput({ transport: { transportMode: '1', vehicleNo: 'KA16AB4567', distanceKm: null } }));
    expect(noDist.ready).toBe(false);
    expect(noDist.problems.some((p) => p.code === 'EWB_DISTANCE')).toBe(true);

    const cancelled = checkEwayReadiness(makeBaseInput({ isCancelled: true }));
    expect(cancelled.ready).toBe(false);
    expect(cancelled.problems[0].code).toBe('EWB_CANCELLED_VOUCHER');

    const badJson = buildEwayPartAPayload(makeBaseInput());
    badJson.billLists[0].fromPincode = 99999; // invalid 5-digit PIN
    badJson.billLists[0].transDistance = '0';
    badJson.billLists[0].itemList[0].hsnCode = 9999;
    const vRes = validateEwayBillJson(badJson);
    expect(vRes.valid).toBe(false);
    expect(vRes.errors.length).toBeGreaterThanOrEqual(3);
  });

  describe('SQLite Migration 055, Audit-Logged Transport Save & E-Invoice EwbDtls Link', () => {
    let tempDir: string;
    let dbPath: string;
    let db: SqliteDatabase;

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p7a2_'));
      dbPath = path.join(tempDir, 'Test7A2.lekha');
      db = new Database(dbPath) as unknown as SqliteDatabase;
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
    });

    afterEach(() => {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    });

    it('saves transport details once via engine and populates both E-Way Bill JSON and E-Invoice EwbDtls', () => {
      const uv = db.prepare('PRAGMA user_version').get() as { user_version: number };
      expect(uv.user_version).toBeGreaterThanOrEqual(55);

      db.prepare(`UPDATE settings SET company_name = ?, gstin = ?, address = ?, city = ?, pincode = ?, state_code = ?`)
        .run('Challakere Steel Works', VALID_KA_GSTIN, 'Industrial Area 1', 'Challakere', '577522', '29');

      db.prepare(`INSERT INTO ledgers (id, name, group_id, gstin, address, city, pincode, state_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run('led_p1', 'Pune Infra Pvt Ltd', 'grp_debtors', VALID_MH_GSTIN, 'MIDC Sector 7', 'Pune', '411026', '27');

      db.prepare(`
        INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, is_interstate, subtotal_paise, cgst_paise, sgst_paise, igst_paise, round_off_paise, total_paise, is_cancelled)
        VALUES ('v_7a2', 'vtype_sales', 'Sales', 'INV-7A2-01', '2026-12-11', 'led_p1', 1, 10000000, 0, 0, 1800000, 0, 11800000, 0)
      `).run();

      db.prepare(`
        INSERT INTO voucher_gst_lines (id, voucher_id, line_no, hsn, supply_type, taxable_paise, rate_bp, cgst_paise, sgst_paise, igst_paise, cess_paise)
        VALUES ('vgl_1', 'v_7a2', 1, '730890', 'B2B', 10000000, 1800, 0, 0, 1800000, 0)
      `).run();

      saveVoucherEwayTransport(db, {
        voucherId: 'v_7a2',
        transporterId: VALID_KA_GSTIN,
        transporterName: 'VRL Logistics',
        transportMode: '1',
        vehicleNumber: 'KA 16 AB 4567',
        vehicleType: 'R',
        distanceKm: 620
      });

      const ewayExport = exportSingleEwayJson(db, 'v_7a2');
      expect(ewayExport.suggestedFileName).toBe('EWayBill_INV-7A2-01.json');
      expect(ewayExport.json.billLists[0].vehicleNo).toBe('KA16AB4567');
      expect(ewayExport.json.billLists[0].transDistance).toBe('620');

      // E-Invoice EwbDtls automatically populated from the same saved transport details!
      const einv = generateEinvoiceJson(db, 'v_7a2', '2026-12-11');
      expect(einv.EwbDtls).toBeDefined();
      expect(einv.EwbDtls.Distance).toBe(620);
      expect(einv.EwbDtls.VehNo).toBe('KA16AB4567');
      expect(einv.EwbDtls.TransName).toBe('VRL Logistics');

      const audits = db.prepare(`SELECT entity_type FROM audit_log WHERE entity_id = 'v_7a2'`).all() as Array<{ entity_type: string }>;
      expect(audits.map((a) => a.entity_type)).toContain('eway_transport');
      expect(audits.map((a) => a.entity_type)).toContain('eway_export');
    });
  });
});
