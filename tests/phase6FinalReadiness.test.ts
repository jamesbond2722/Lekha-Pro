import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { VIEW_SCOPE, isViewEnabled } from '../src/config/releaseScope';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { GATEWAY_SHORTCUTS } from '../src/shortcuts/gatewayShortcuts';
import { buildToolsMenu } from '../src/components/layout/toolsMenuItems';

const testDir = path.resolve(__dirname, '../temp_test_phase6');

describe('Phase 6: Final Entity Readiness, Clean Navigation & Rule Compliance', () => {
  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('has all 13 organisation types ready in entity_registry.json and creates OPC, HUF, AOP_BOI cleanly', () => {
    const registryPath = path.resolve(__dirname, '../electron/templates/entity_registry.json');
    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));

    const primaryKeys = Object.keys(registry).filter((k) => registry[k].order !== null);
    expect(primaryKeys).toHaveLength(13);
    for (const key of primaryKeys) {
      expect(registry[key].status).toBe('ready');
      expect(registry[key].entityTemplate).toBeTruthy();
      expect(registry[key].primaryFormat).toBeTruthy();
    }

    for (const entityType of ['ONE_PERSON_COMPANY', 'HUF', 'AOP_BOI'] as const) {
      const dbPath = path.join(testDir, `${entityType}.lekha`);
      seedCompanyDatabase({
        filePath: dbPath,
        companyName: `Test ${entityType}`,
        state: 'Karnataka',
        stateCode: '29',
        financialYearStart: '2024-04-01',
        financialYearEnd: '2025-03-31',
        booksBeginningFrom: '2024-04-01',
        entityType,
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'UNREGISTERED',
        templatesDir: path.resolve(__dirname, '../electron/templates'),
        migrationsDir: path.resolve(__dirname, '../electron/migrations')
      } as any);
      const db = new Database(dbPath);
      try {
        const ledgerCount = (db.prepare('SELECT COUNT(*) as c FROM ledgers').get() as any).c;
        expect(ledgerCount).toBeGreaterThan(0);
      } finally {
        db.close();
      }
    }
  });

  it('removes disabled views from Go-To options and complies with brand wording rules', () => {
    const disabledTitles = VIEW_SCOPE.filter((v) => !v.enabled).map((v) => v.title);
    const { allOptions } = buildGoToOptions({
      setActiveView: () => {},
      openTab: () => {},
      openVoucherModal: () => {},
      closeModal: () => {},
      ledgers: [],
      stockItems: []
    });

    for (const opt of allOptions) {
      expect(disabledTitles).not.toContain(opt.title);
    }
    expect(isViewEnabled('yearEndClosing')).toBe(true);
    expect(isViewEnabled('configure')).toBe(true);
    expect(isViewEnabled('xmlMigration')).toBe(true);

    for (const sc of GATEWAY_SHORTCUTS) {
      expect(sc.label.toLowerCase()).not.toContain('tally');
      expect(sc.description.toLowerCase()).not.toContain('tally');
    }
    const groups = buildToolsMenu({ tally_xml: () => {}, configure: () => {} }, { isOwner: true });
    for (const g of groups) {
      for (const item of g.items) {
        expect(item.label.toLowerCase()).not.toContain('tally');
      }
    }
  });
});
