import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';
import { createPreMigrationBackup } from '../../electron/db/dbSafety';
import { verifyOfflineUpdateFile, writeSupportBundle } from '../../electron/engine/supportAndUpdate';
import { SAMPLE_IDENTITY } from '../../src/shared/sampleIdentity';

describe('R-Phase 5: Sales #1521 Charge-GST Math Hypothesis Verification', () => {
  it('proves a Rs 700 taxable charge at 18% produces exactly Rs 126.00 (12600 paise) tax difference', () => {
    const itemTaxablePaise = 867500; // Rs 8,675.00 @ 18% = Rs 1,561.50
    const chargeTaxablePaise = 70000; // Rs 700.00 @ 18% = Rs 126.00
    const itemTaxPaise = Math.round((itemTaxablePaise * 1800) / 10000);
    const chargeTaxPaise = Math.round((chargeTaxablePaise * 1800) / 10000);

    expect(itemTaxPaise).toBe(156150);
    expect(chargeTaxPaise).toBe(12600);
    expect(itemTaxPaise + chargeTaxPaise).toBe(168750); // Rs 1,687.50 total voucher GST
  });
});

describe('R-Phase 5: Pre-migration DB backup, SHA-256 update verifier & Support Bundle', () => {
  it('creates a pre-migration backup copy of an existing company file', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-r5-bak-'));
    const dbFile = path.join(dir, 'demo.lekha');
    fs.writeFileSync(dbFile, 'SQLite dummy content');
    try {
      const res = createPreMigrationBackup(dbFile);
      expect(res.created).toBe(true);
      expect(res.backupPath && fs.existsSync(res.backupPath)).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('verifies offline update installer SHA-256 and rejects tampered checksums', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-r5-upd-'));
    const exeFile = path.join(dir, 'LekhaPro-Setup.exe');
    fs.writeFileSync(exeFile, 'mock-installer-binary-bytes');
    const trueHash = crypto.createHash('sha256').update('mock-installer-binary-bytes').digest('hex');
    try {
      const okRes = verifyOfflineUpdateFile(exeFile, trueHash);
      expect(okRes.ok).toBe(true);
      expect(okRes.actualSha256).toBe(trueHash);

      const badRes = verifyOfflineUpdateFile(exeFile, '0'.repeat(64));
      expect(badRes.ok).toBe(false);
      expect(badRes.error).toContain('Checksum mismatch');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('creates a privacy-safe support bundle with zero accounting records', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-r5-sup-'));
    const logFile = path.join(dir, 'main.log');
    fs.writeFileSync(logFile, '2026-12-10 INFO LekhaPro started\n');
    try {
      const res = writeSupportBundle({
        outputDir: dir,
        logFilePath: logFile,
        diagnostics: { appVersion: '1.0.0', companyDemo: SAMPLE_IDENTITY.companyName },
      });
      expect(res.ok).toBe(true);
      const written = JSON.parse(fs.readFileSync(res.bundlePath, 'utf8'));
      expect(written.privacyNotice).toContain('No accounting data');
      expect(written.recentLogTail.length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
