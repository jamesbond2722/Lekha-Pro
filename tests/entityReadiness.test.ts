import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import { generateBalanceSheetReport } from '../electron/engine/reports';
import {
  ENTITY_GROUPS,
  firstCreatableEntity,
  groupEntitiesForWizard,
  isEntityCreatable,
  readinessLabel,
  type EntityRegistry
} from '../src/shared/entityReadiness';

const templatesDir = path.resolve(__dirname, '../electron/templates');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');
const testDir = path.resolve(__dirname, '../temp_test_readiness');

const registry: EntityRegistry = JSON.parse(
  fs.readFileSync(path.join(templatesDir, 'entity_registry.json'), 'utf8')
);

describe('The wizard list comes from the registry', () => {
  it('shows the three groups from the design, each with entries', () => {
    const grouped = groupEntitiesForWizard(registry);

    expect(grouped.map((g) => g.group.key)).toEqual(ENTITY_GROUPS.map((g) => g.key));
    for (const section of grouped) {
      expect(section.entries.length).toBeGreaterThan(0);
    }
  });

  it('keeps every entry in the group the registry names', () => {
    for (const section of groupEntitiesForWizard(registry)) {
      for (const entry of section.entries) {
        expect(entry.group).toBe(section.group.key);
      }
    }
  });

  it('hides the internal aliases and keeps the real types', () => {
    const shown = groupEntitiesForWizard(registry)
      .flatMap((section) => section.entries)
      .map((entry) => entry.id);

    expect(shown).not.toContain('COMPANY');
    expect(shown).not.toContain('TRUST');
    expect(shown).toContain('PROPRIETORSHIP');
    expect(shown).toContain('PVT_LTD');
    expect(shown).toContain('HOUSING_SOCIETY');
  });

  it('marks a type with no template as coming soon and not creatable', () => {
    const opc = registry['ONE_PERSON_COMPANY'];
    expect(readinessLabel(opc.status).text).toBe('Coming soon');
    expect(isEntityCreatable(opc)).toBe(false);
  });

  it('starts the wizard on a type that can really be created', () => {
    const first = firstCreatableEntity(groupEntitiesForWizard(registry));
    expect(first).toBeTruthy();
    expect(isEntityCreatable(first!)).toBe(true);
  });

  it('labels an unproven type honestly', () => {
    expect(readinessLabel('ready').text).toBe('Ready');
    expect(readinessLabel('partly_ready').text).toBe('Partly ready');
    expect(readinessLabel('coming_soon').text).toBe('Coming soon');
  });
});

describe('Every type marked Ready or Partly ready really creates a company', () => {
  const creatable = Object.values(registry).filter(
    (entry) => entry.group && isEntityCreatable(entry)
  );

  beforeAll(() => {
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Windows may still hold a WAL file; the result is unaffected.
    }
  });

  it('has at least three usable types', () => {
    expect(creatable.length).toBeGreaterThanOrEqual(3);
  });

  for (const entry of creatable) {
    it(`creates a balanced ${entry.label} company`, () => {
      // A fresh name each run avoids a stale file from an earlier Windows run
      // whose WAL handle was still open.
      const filePath = path.join(testDir, `${entry.id}_${Date.now()}_test.lekha`);

      const res = seedCompanyDatabase({
        filePath,
        companyName: `${entry.label} Test`,
        state: 'Maharashtra',
        stateCode: '27',
        financialYearStart: '2025-04-01',
        financialYearEnd: '2026-03-31',
        booksBeginningFrom: '2025-04-01',
        entityType: entry.id as any,
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'REGULAR',
        proprietorName: 'Test Owner',
        partners: [
          { name: 'First Partner', profitShareBp: 6000 },
          { name: 'Second Partner', profitShareBp: 4000 }
        ],
        templatesDir,
        migrationsDir
      });

      expect(res.success).toBe(true);

      const db = new Database(filePath, { readonly: true });
      const sheet = generateBalanceSheetReport(db, { toDate: '2026-03-31' });
      const profile = db.prepare('SELECT entity_type, statement_format FROM entity_profile').get() as any;

      expect(sheet.isBalanced).toBe(true);
      expect(profile.entity_type).toBe(entry.id);
      expect(profile.statement_format).toBeTruthy();

      const unmapped = db
        .prepare(`
          SELECT COUNT(*) AS count FROM ledgers l
          JOIN account_groups g ON l.group_id = g.id
          WHERE COALESCE(l.fs_line_override, g.fs_line_code) IS NULL
        `)
        .get() as { count: number };
      expect(unmapped.count).toBe(0);

      db.close();
    });
  }
});

describe('A type marked Coming soon cannot be created from the wizard', () => {
  it('refuses the one-person company and leaves no file behind', () => {
    const filePath = path.join(testDir, `opc_refused_${Date.now()}.lekha`);
    expect(() =>
      seedCompanyDatabase({
        filePath,
        companyName: 'Future OPC',
        state: 'Maharashtra',
        stateCode: '27',
        financialYearStart: '2025-04-01',
        financialYearEnd: '2026-03-31',
        booksBeginningFrom: '2025-04-01',
        entityType: 'ONE_PERSON_COMPANY' as any,
        businessType: 'SERVICE',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'REGULAR',
        templatesDir,
        migrationsDir
      })
    ).toThrow(/coming soon/i);
    expect(fs.existsSync(filePath)).toBe(false);
  });
});
