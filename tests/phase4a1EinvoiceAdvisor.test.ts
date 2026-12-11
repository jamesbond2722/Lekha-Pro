/**
 * LekhaPro: Phase 4A-1 — e-Invoice Rules Table, Migration 050, Audit Log, and Applicability Advisor Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { loadGstThresholds, saveGstThreshold } from '../electron/engine/gst/applicabilityFacts';
import {
  adviseEinvoiceForCompany,
  evaluateEinvoiceApplicability
} from '../electron/engine/gst/einvoiceApplicabilityAdvisor';
import type { GstCompanyProfileInput } from '../src/shared/gstApplicability';

const ABOVE_5CR_PROFILE: GstCompanyProfileInput = {
  gstin: '29AACCT3705E1Z5',
  registrationType: 'regular',
  filingFrequency: 'monthly',
  aggregateTurnoverPaise: 600_000_000,
  exemptCategory: 'none',
  eInvoiceOverride: null
};

describe('Phase 4A-1: e-Invoice Dated Rules Table & Applicability Advisor', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p4a1_'));
    dbPath = path.join(tempDir, 'Test4A1.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('seeds official e-Invoice rules in gst_thresholds via migration 050 and logs audit_log on edit', () => {
    const { map, rows } = loadGstThresholds(db);
    expect(map.EINVOICE_TURNOVER_PAISE).toBe(500_000_000);
    expect(map.EINVOICE_REPORTING_WINDOW_DAYS).toBe(30);
    expect(map.EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE).toBe(1_000_000_000);
    expect(rows.find((r) => r.key === 'EINVOICE_TURNOVER_PAISE')?.sourceRef).toBe('Notification 10/2023-CT');

    saveGstThreshold(db, {
      key: 'EINVOICE_TURNOVER_PAISE',
      valuePaiseOrInt: 400_000_000,
      effectiveFrom: '2027-04-01',
      note: 'Custom test threshold'
    });

    const updated = loadGstThresholds(db);
    expect(updated.map.EINVOICE_TURNOVER_PAISE).toBe(400_000_000);

    const auditRow = db
      .prepare("SELECT entity_type, entity_id, action FROM audit_log WHERE entity_type = 'gst_threshold' AND entity_id = 'EINVOICE_TURNOVER_PAISE'")
      .get() as any;
    expect(auditRow).toMatchObject({
      entity_type: 'gst_threshold',
      entity_id: 'EINVOICE_TURNOVER_PAISE',
      action: 'ALTER'
    });
  });

  it('covers REQUIRED across B2B, EXPWP, EXPWOP, SEZWP, SEZWOP, DEXP, CRN, DBN, and RCM', () => {
    for (const cat of ['B2B', 'EXPWP', 'EXPWOP', 'SEZWP', 'SEZWOP', 'DEXP'] as const) {
      const res = adviseEinvoiceForCompany(db, ABOVE_5CR_PROFILE, {
        voucherType: 'Sales',
        voucherNumber: 'INV-101',
        voucherDate: '2026-12-10',
        asOfDate: '2026-12-11',
        supplyCategory: cat,
        recipientGstin: cat.startsWith('EXP') ? null : '29AAFFC8126N1ZZ',
        totalInvoicePaise: 118000,
        hasAllItemHsn: true
      });
      expect(res.status, `Category ${cat} should be REQUIRED`).toBe('REQUIRED');
    }

    for (const vType of ['Credit Note', 'Debit Note'] as const) {
      const res = adviseEinvoiceForCompany(db, ABOVE_5CR_PROFILE, {
        voucherType: vType,
        voucherNumber: 'CN-01',
        voucherDate: '2026-12-10',
        asOfDate: '2026-12-11',
        isRcm: true,
        supplyCategory: 'B2B',
        recipientGstin: '29AAFFC8126N1ZZ',
        totalInvoicePaise: 59000
      });
      expect(res.status).toBe('REQUIRED');
      expect(res.reason).toContain('RCM');
    }
  });

  it('returns NOT_REQUIRED for B2C, Composition, Exempt Categories, Cancelled Vouchers, and User Override Off', () => {
    expect(
      evaluateEinvoiceApplicability(ABOVE_5CR_PROFILE, {
        voucherType: 'Sales',
        supplyCategory: 'B2C',
        totalInvoicePaise: 50000
      }).status
    ).toBe('NOT_REQUIRED');

    expect(
      evaluateEinvoiceApplicability(
        { ...ABOVE_5CR_PROFILE, registrationType: 'composition' },
        { voucherType: 'Sales', supplyCategory: 'B2B', recipientGstin: '29AAFFC8126N1ZZ', totalInvoicePaise: 50000 }
      ).status
    ).toBe('NOT_REQUIRED');

    for (const ex of ['sez_unit', 'bank_nbfc_insurer', 'gta', 'passenger_transport', 'multiplex_cinema', 'govt_local_authority'] as const) {
      const res = evaluateEinvoiceApplicability(
        { ...ABOVE_5CR_PROFILE, exemptCategory: ex },
        { voucherType: 'Sales', supplyCategory: 'B2B', recipientGstin: '29AAFFC8126N1ZZ', totalInvoicePaise: 50000 }
      );
      expect(res.status).toBe('NOT_REQUIRED');
    }

    expect(
      evaluateEinvoiceApplicability(ABOVE_5CR_PROFILE, {
        voucherType: 'Sales',
        isCancelled: true,
        supplyCategory: 'B2B',
        recipientGstin: '29AAFFC8126N1ZZ',
        totalInvoicePaise: 50000
      }).status
    ).toBe('NOT_REQUIRED');

    expect(
      evaluateEinvoiceApplicability(
        { ...ABOVE_5CR_PROFILE, eInvoiceOverride: false },
        { voucherType: 'Sales', supplyCategory: 'B2B', recipientGstin: '29AAFFC8126N1ZZ', totalInvoicePaise: 50000 }
      ).status
    ).toBe('NOT_REQUIRED');
  });

  it('returns OPTIONAL below turnover threshold and REQUIRED when overridden ON', () => {
    const belowProfile: GstCompanyProfileInput = {
      ...ABOVE_5CR_PROFILE,
      aggregateTurnoverPaise: 200_000_000
    };
    const opt = adviseEinvoiceForCompany(db, belowProfile, {
      voucherType: 'Sales',
      voucherNumber: 'S-20',
      voucherDate: '2026-12-10',
      supplyCategory: 'B2B',
      recipientGstin: '29AAFFC8126N1ZZ',
      totalInvoicePaise: 118000
    });
    expect(opt.status).toBe('OPTIONAL');

    const forced = adviseEinvoiceForCompany(db, { ...belowProfile, eInvoiceOverride: true }, {
      voucherType: 'Sales',
      voucherNumber: 'S-20',
      voucherDate: '2026-12-10',
      supplyCategory: 'B2B',
      recipientGstin: '29AAFFC8126N1ZZ',
      totalInvoicePaise: 118000
    });
    expect(forced.status).toBe('REQUIRED');
  });

  it('returns BLOCKED with actionable missingItems when mandatory details are missing or >30-day window expired', () => {
    const blocked = adviseEinvoiceForCompany(
      db,
      { ...ABOVE_5CR_PROFILE, aggregateTurnoverPaise: 1_200_000_000 },
      {
        voucherType: 'Sales',
        voucherNumber: '',
        voucherDate: '2026-10-01',
        asOfDate: '2026-12-11',
        supplyCategory: 'B2B',
        recipientGstin: '',
        totalInvoicePaise: 0,
        hasAllItemHsn: false
      }
    );
    expect(blocked.status).toBe('BLOCKED');
    expect(blocked.isReportingWindowExpired).toBe(true);
    const codes = blocked.missingItems.map((m) => m.code);
    expect(codes).toContain('BUYER_GSTIN_MISSING');
    expect(codes).toContain('DOC_NO_MISSING');
    expect(codes).toContain('TOTAL_VALUE_ZERO');
    expect(codes).toContain('ITEM_HSN_MISSING');
    expect(codes).toContain('REPORTING_WINDOW_EXPIRED');
  });
});
