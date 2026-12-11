/**
 * LekhaPro: Phase 17 DB Migration 022 & Dual Income-Tax Act 1961/2025 Helper Tests
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { getSectionMappings } from '../electron/engine/tax/tdsMasters';
import { buildFyComplianceSchedule } from '../electron/engine/tax/complianceEngine';
import { formatDualSection, lookupDualSection, resolveActMode } from '../src/shared/incomeTaxActMap';

describe('Phase 17: Income-Tax Act 1961 <-> 2025 Mapping (DB & Helpers)', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);
  });

  it('17.1: Migration 022 seeds full 1961 <-> 2025 correspondence table in SQLite', () => {
    const mappings = getSectionMappings(db);
    expect(mappings.length).toBeGreaterThanOrEqual(14);

    const byOld = new Map(mappings.map((m) => [m.old_ref, m.new_ref]));
    expect(byOld.get('194C')).toBe('Sec 393(1) [1023/1024]');
    expect(byOld.get('194J(a)')).toBe('Sec 393(1) [1026]');
    expect(byOld.get('194J(b)')).toBe('Sec 393(1) [1027]');
    expect(byOld.get('194I')).toBe('Sec 393(1) [1008/1009]');
    expect(byOld.get('206C(1H)')).toBe('Sec 394');
    expect(byOld.get('80G')).toBe('Sec 133');
    expect(byOld.get('Sec 32')).toBe('Sec 33');
    expect(byOld.get('44AD')).toBe('Sec 58 (Sl. 1)');
    expect(byOld.get('44ADA')).toBe('Sec 58 (Sl. 3)');
    expect(byOld.get('208-211')).toBe('Sec 403-405');
    expect(byOld.get('234B/234C')).toBe('Sec 424-425');
  });

  it('17.2: Shared dual section helper resolves FY auto-mode & formats sections', () => {
    expect(resolveActMode('auto', '2026-04-01')).toBe('both');
    expect(resolveActMode('auto', '2025-04-01')).toBe('1961');
    expect(resolveActMode('2025', '2025-04-01')).toBe('2025');

    expect(lookupDualSection('80G')?.act2025).toBe('Sec 133');
    expect(formatDualSection('194C', '1961')).toBe('Sec 194C');
    expect(formatDualSection('194C', '2025')).toBe('Sec 393(1) [1023/1024]');
    expect(formatDualSection('194C', 'both')).toBe('Sec 393(1) [1023/1024] (Sec 194C)');
    expect(formatDualSection('32', 'both')).toBe('Sec 33 (Sec 32)');
  });

  it('17.3: Compliance calendar uses dual 2025/1961 Act labels from FY 2026-27 onwards', () => {
    const fy26 = buildFyComplianceSchedule(2026);
    const tdsItem = fy26.find((i) => i.id.startsWith('tds_281_2026_'));
    const advItem = fy26.find((i) => i.id.startsWith('adv_tax_q1_2026'));
    expect(tdsItem?.description).toContain('Sec 393(1)');
    expect(advItem?.description).toContain('Sec 403-405');

    const fy25 = buildFyComplianceSchedule(2025);
    const tdsItem25 = fy25.find((i) => i.id.startsWith('tds_281_2025_'));
    const advItem25 = fy25.find((i) => i.id.startsWith('adv_tax_q1_2025'));
    expect(tdsItem25?.description).toContain('194C');
    expect(tdsItem25?.description).not.toContain('Sec 393(1)');
    expect(advItem25?.description).toContain('Sec 211');
  });
});
