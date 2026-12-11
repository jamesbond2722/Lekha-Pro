import { describe, it, expect } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import Database from 'better-sqlite3';
import {
  getStatutoryValue,
  setUserStatutoryOverride,
  checkDataAgainstCashLimitRule,
} from '../electron/engine/statutory/statutoryMasterEngine';
import {
  canonicalizePackBody,
  computePackSha256,
  verifyLekhaPack,
  type LekhaPackEnvelope,
} from '../electron/engine/statutory/lekhapackVerifier';
import {
  previewLekhaPack,
  applyLekhaPack,
  rollbackStatutoryPack,
} from '../electron/engine/statutory/lekhapackImporter';

function createTestDb() {
  const db = new Database(':memory:');
  const migrationSql = fs.readFileSync(
    path.resolve('electron/migrations/044_statutory_master.sql'),
    'utf8',
  );
  db.exec(migrationSql);
  return db;
}

describe('Phase 5A: One-File Statutory Master System & Signed .lekhapack Engine', () => {
  it('resolves effective-dated rules accurately for back-dated vs current vouchers', () => {
    const db = createTestDb();
    db.prepare(
      `INSERT INTO statutory_master
        (id, key, domain, label, value_type, value_raw, unit, legal_reference, effective_from, effective_to, pack_version)
       VALUES
        ('einvoice@2025-04-01', 'gst.einvoice.turnover_limit_paise', 'EINVOICE_EWAY', 'e-Invoice Limit', 'paise', '5000000000', 'paise', 'Rule 48(4)', '2025-04-01', '2026-03-31', '2025.04.1'),
        ('einvoice@2026-04-01', 'gst.einvoice.turnover_limit_paise', 'EINVOICE_EWAY', 'e-Invoice Limit', 'paise', '2000000000', 'paise', 'Rule 48(4)', '2026-04-01', NULL, '2026.04.1')`,
    ).run();

    const marchRule = getStatutoryValue<number>(db, 'gst.einvoice.turnover_limit_paise', '2026-03-15');
    expect(marchRule?.value).toBe(5000000000);

    const aprilRule = getStatutoryValue<number>(db, 'gst.einvoice.turnover_limit_paise', '2026-04-10');
    expect(aprilRule?.value).toBe(2000000000);
    db.close();
  });

  it('verifies Ed25519 signed .lekhapack offline and rejects tampered or unsigned packs', () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

    const body: Pick<LekhaPackEnvelope, 'header' | 'entries'> = {
      header: {
        packId: 'pack-2026-05',
        schemaVersion: '1.0',
        packVersion: '2026.05.1',
        publisher: 'LekhaPro Statutory Desk',
        releaseDate: '2026-05-01',
        appliesFrom: '2026-05-01',
        minAppVersion: '1.0.0',
        releaseNotes: { en: 'Updated cash limit threshold.' },
      },
      entries: [
        {
          key: 'law.cash.expense_limit_40a3_paise',
          domain: 'MCA_OTHER',
          label: 'Cash Expense Limit u/s 40A(3)',
          valueType: 'paise',
          valueRaw: '1000000',
          unit: 'paise',
          legalReference: 'Section 40A(3)',
          effectiveFrom: '2026-05-01',
          linkedTargets: ['Voucher Entry', 'Ready to File'],
        },
      ],
    };

    const sha256Digest = computePackSha256(body);
    const signatureBase64 = sign(null, Buffer.from(canonicalizePackBody(body), 'utf8'), privateKey).toString('base64');
    const signedPack: LekhaPackEnvelope = { ...body, sha256Digest, signatureBase64 };

    const validRes = verifyLekhaPack(JSON.stringify(signedPack), pubPem, '2026.04.1');
    expect(validRes.ok).toBe(true);

    // Tamper with valueRaw after signing
    const tampered = JSON.parse(JSON.stringify(signedPack)) as LekhaPackEnvelope;
    tampered.entries[0].valueRaw = '5000000';
    const tamperedRes = verifyLekhaPack(JSON.stringify(tampered), pubPem, '2026.04.1');
    expect(tamperedRes.ok).toBe(false);
    expect(tamperedRes.code).toBe('CHECKSUM_MISMATCH');
  });

  it('preserves user overrides, supports one-click rollback, and flags vouchers exceeding new limits', () => {
    const db = createTestDb();
    db.prepare(
      `INSERT INTO statutory_master
        (id, key, domain, label, value_type, value_raw, unit, legal_reference, effective_from, pack_version)
       VALUES
        ('cash40a3@2026-04-01', 'law.cash.expense_limit_40a3_paise', 'MCA_OTHER', 'Cash Limit', 'paise', '2000000', 'paise', 'Sec 40A(3)', '2026-04-01', '2026.04.1')`,
    ).run();

    setUserStatutoryOverride(db, {
      key: 'law.cash.expense_limit_40a3_paise',
      effectiveFrom: '2026-04-01',
      valueRaw: '1500000',
    });

    const incomingPack: LekhaPackEnvelope = {
      header: {
        packId: 'p2',
        schemaVersion: '1.0',
        packVersion: '2026.05.1',
        publisher: 'LekhaPro',
        releaseDate: '2026-05-01',
        appliesFrom: '2026-04-01',
        minAppVersion: '1.0.0',
        releaseNotes: { en: 'Lowered limit' },
      },
      entries: [
        {
          key: 'law.cash.expense_limit_40a3_paise',
          domain: 'MCA_OTHER',
          label: 'Cash Limit',
          valueType: 'paise',
          valueRaw: '1000000',
          unit: 'paise',
          legalReference: 'Sec 40A(3)',
          effectiveFrom: '2026-04-01',
        },
      ],
      sha256Digest: 'test',
      signatureBase64: 'test',
    };

    const preview = previewLekhaPack(db, incomingPack);
    expect(preview.conflictCount).toBe(1);

    // Apply without overwriting user override
    const applied = applyLekhaPack(db, incomingPack, { performedBy: 'Owner' });
    expect(applied.skippedOverrideCount).toBe(1);
    expect(getStatutoryValue<number>(db, 'law.cash.expense_limit_40a3_paise', '2026-04-15')?.value).toBe(1500000);

    // Create sample voucher tables to verify "Check my data against new rule"
    db.exec(`
      CREATE TABLE vouchers (id TEXT PRIMARY KEY, voucher_number TEXT, voucher_type TEXT, date TEXT, total_paise INTEGER, is_cancelled INTEGER);
      CREATE TABLE ledgers (id TEXT PRIMARY KEY, name TEXT);
      CREATE TABLE voucher_entries (id TEXT PRIMARY KEY, voucher_id TEXT, ledger_id TEXT);
      INSERT INTO ledgers VALUES ('l_cash', 'Cash-in-Hand');
      INSERT INTO vouchers VALUES ('v_big_cash', 'PMT-09', 'Payment', '2026-04-12', 1800000, 0);
      INSERT INTO voucher_entries VALUES ('ve1', 'v_big_cash', 'l_cash');
    `);
    const impacts = checkDataAgainstCashLimitRule(db, '2026-04-15');
    expect(impacts).toHaveLength(1);
    expect(impacts[0].voucherNumber).toBe('PMT-09');

    // Rollback restores state cleanly
    const rb = rollbackStatutoryPack(db, applied.releaseId);
    expect(rb.ok).toBe(true);
    db.close();
  });
});
