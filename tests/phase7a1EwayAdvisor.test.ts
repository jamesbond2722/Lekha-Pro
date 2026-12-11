/**
 * LekhaPro: Phase 7A-1 — E-Way Bill Rules Seed (Migration 054), Per-State Thresholds & Advisor Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { saveGstThreshold } from '../electron/engine/gst/applicabilityFacts';
import { adviseEwayForCompany, evaluateEwayApplicability } from '../electron/engine/gst/ewayApplicabilityAdvisor';

describe('Phase 7A-1: E-Way Bill Rules Table & Applicability Advisor', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p7a1_'));
    dbPath = path.join(tempDir, 'Test7A1.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('applies per-state intra-state thresholds (e.g. AP 50,000 vs KA 100,000) and supports custom rule edits', () => {
    const kaBelow = adviseEwayForCompany(db, {
      scenario: 'sales',
      isInterState: false,
      fromStateCode: '29',
      toStateCode: '29',
      consignmentValuePaise: 7_500_000 // Rs 75,000
    });
    expect(kaBelow.status).toBe('OPTIONAL');
    expect(kaBelow.thresholdPaise).toBe(10_000_000);

    const apAbove = adviseEwayForCompany(db, {
      scenario: 'sales',
      isInterState: false,
      fromStateCode: '37',
      toStateCode: '37',
      consignmentValuePaise: 7_500_000 // Rs 75,000 > Rs 50,000 AP limit
    });
    expect(apAbove.status).toBe('REQUIRED');
    expect(apAbove.thresholdPaise).toBe(5_000_000);

    saveGstThreshold(db, { key: 'EWAY_INTRASTATE_STATE_29_PAISE', valuePaiseOrInt: 5_000_000 });
    expect(
      adviseEwayForCompany(db, {
        scenario: 'sales',
        isInterState: false,
        fromStateCode: '29',
        toStateCode: '29',
        consignmentValuePaise: 7_500_000
      }).status
    ).toBe('REQUIRED');
  });

  it('covers sales, purchase return, credit note, delivery challan, stock transfers, job work, exports, exempt goods & below-threshold toggle', () => {
    for (const sc of [
      'sales',
      'purchase_return',
      'credit_note_goods',
      'delivery_challan',
      'stock_transfer_godown',
      'stock_transfer_branch',
      'job_work_out',
      'job_work_in',
      'export'
    ] as const) {
      const d = evaluateEwayApplicability({
        scenario: sc,
        isInterState: true,
        fromStateCode: '29',
        toStateCode: '27',
        consignmentValuePaise: 6_000_000
      });
      expect(d.status).toBe('REQUIRED');
    }

    expect(
      evaluateEwayApplicability({
        scenario: 'exempt_goods',
        isInterState: true,
        consignmentValuePaise: 10_000_000
      }).status
    ).toBe('NOT_REQUIRED');

    expect(
      evaluateEwayApplicability({
        scenario: 'sales',
        isInterState: false,
        fromStateCode: '29',
        consignmentValuePaise: 2_000_000,
        generateBelowThreshold: true
      }).status
    ).toBe('REQUIRED');

    const blocked = evaluateEwayApplicability({
      scenario: 'sales',
      isInterState: true,
      consignmentValuePaise: 8_000_000,
      hasHsnAndQty: false
    });
    expect(blocked.status).toBe('BLOCKED');
    expect(blocked.missingItems.length).toBe(1);
  });
});
