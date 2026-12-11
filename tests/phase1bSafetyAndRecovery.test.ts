import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import Database from 'better-sqlite3';
import {
  saveRecoveryDraft,
  loadRecoveryDraft,
  clearRecoveryDraft,
} from '../electron/engine/vouchers/draftRecoveryEngine';
import { evaluateBackupSafety } from '../src/components/layout/BackupSafetyLight';
import {
  GOLDEN_LEDGERS,
  GOLDEN_VOUCHERS,
  GOLDEN_EXPECTED_TOTALS,
} from '../electron/engine/seed/goldenCompanySeed';

describe('Phase 1B: Safety Net, Recovery, Backup Light & Golden Company', () => {
  it('saves, loads, and clears unposted recovery drafts in SQLite without touching audit_log', () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const saved = saveRecoveryDraft(db, {
      companyId: 'co_1',
      voucherType: 'Sales',
      partyName: 'Sample Customer A',
      totalPaise: 106200,
      draftPayload: { voucherDate: '2026-04-12', narration: 'Draft invoice' },
    });

    expect(saved.totalPaise).toBe(106200);
    const loaded = loadRecoveryDraft(db, 'co_1');
    expect(loaded).not.toBeNull();
    expect(loaded?.partyName).toBe('Sample Customer A');
    expect(loaded?.draftPayload.narration).toBe('Draft invoice');

    clearRecoveryDraft(db, 'co_1');
    expect(loadRecoveryDraft(db, 'co_1')).toBeNull();
    db.close();
  });

  it('evaluates Backup Safety Light thresholds accurately (green, amber, red)', () => {
    const now = Date.parse('2026-05-10T12:00:00.000Z');
    expect(evaluateBackupSafety(null, now).level).toBe('red');
    expect(evaluateBackupSafety('2026-05-10T08:00:00.000Z', now).level).toBe('green');
    expect(evaluateBackupSafety('2026-05-08T10:00:00.000Z', now).level).toBe('amber');
    expect(evaluateBackupSafety('2026-05-01T10:00:00.000Z', now).level).toBe('red');
  });

  it('eliminates native window.confirm/alert/prompt from voucher form hooks', () => {
    const files = [
      'src/components/vouchers/useVoucherForm.ts',
      'src/components/vouchers/useVoucherSaveFlow.ts',
      'src/components/vouchers/useVoucherTypeSwitch.ts',
    ];
    for (const rel of files) {
      const content = fs.readFileSync(path.resolve(rel), 'utf8');
      expect(content).not.toMatch(/window\.(confirm|alert|prompt)/);
    }
  });

  it('maintains strict integer-paise double-entry balance in Golden Company seed', () => {
    let openDr = 0;
    let openCr = 0;
    for (const led of GOLDEN_LEDGERS) {
      expect(Number.isInteger(led.openingBalancePaise)).toBe(true);
      if (led.openingType === 'Dr') openDr += led.openingBalancePaise;
      else openCr += led.openingBalancePaise;
    }
    expect(openDr).toBe(GOLDEN_EXPECTED_TOTALS.openingTrialBalanceDrPaise);
    expect(openCr).toBe(GOLDEN_EXPECTED_TOTALS.openingTrialBalanceCrPaise);

    for (const v of GOLDEN_VOUCHERS) {
      const dr = v.lines.filter((l) => l.type === 'Dr').reduce((s, l) => s + l.amountPaise, 0);
      const cr = v.lines.filter((l) => l.type === 'Cr').reduce((s, l) => s + l.amountPaise, 0);
      expect(dr).toBe(cr);
    }
  });
});
