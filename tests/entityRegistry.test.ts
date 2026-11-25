import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

interface EntityRegistryEntry {
  label: string;
  status: 'ready' | 'partly_ready' | 'coming_soon' | 'available';
  baseGroups?: string;
  templateGroups?: string;
  entityTemplate?: string | null;
  primaryFormat?: string | null;
  secondaryFormats?: string[];
  partnerRecords?: boolean;
  capitalNote?: string;
}

interface GroupDef {
  name: string;
  parent: string | null;
  nature: string;
  affectsGrossProfit: boolean;
  isSystem: boolean;
  isTemplate: boolean;
  fsLineCode: string | null;
  maturityClass: string;
}

interface LedgerDef {
  name: string;
  group: string;
  nature: string;
  isReserved?: boolean;
  partnerRole?: string;
}

interface EntityTemplate {
  entityType: string;
  groups: GroupDef[];
  ledgers: LedgerDef[];
}

interface FSFormat {
  formatCode: string;
  lines: Array<{ lineCode: string }>;
}

describe('Entity Registry and Entity Templates', () => {
  const templatesDir = path.resolve(__dirname, '../electron/templates');
  const registryPath = path.join(templatesDir, 'entity_registry.json');

  it('should load entity_registry.json and verify all file paths exist', () => {
    expect(fs.existsSync(registryPath)).toBe(true);
    const registry: Record<string, EntityRegistryEntry> = JSON.parse(
      fs.readFileSync(registryPath, 'utf8')
    );

    expect(registry['PROPRIETORSHIP']).toBeDefined();
    expect(registry['PARTNERSHIP']).toBeDefined();

    for (const [entityKey, entry] of Object.entries(registry)) {
      expect(entry.label).toBeTruthy();
      if (entry.status !== 'coming_soon') {
        expect(entry.baseGroups).toBeTruthy();
        expect(fs.existsSync(path.join(templatesDir, entry.baseGroups!))).toBe(true);

        expect(entry.templateGroups).toBeTruthy();
        expect(fs.existsSync(path.join(templatesDir, entry.templateGroups!))).toBe(true);

        expect(entry.entityTemplate).toBeTruthy();
        expect(fs.existsSync(path.join(templatesDir, entry.entityTemplate!))).toBe(true);

        expect(entry.primaryFormat).toBeTruthy();
        expect(fs.existsSync(path.join(templatesDir, entry.primaryFormat!))).toBe(true);

        if (entry.secondaryFormats) {
          for (const secFormat of entry.secondaryFormats) {
            expect(fs.existsSync(path.join(templatesDir, secFormat))).toBe(true);
          }
        }
      }
    }
  });

  const availableEntities = [
    'PROPRIETORSHIP',
    'PARTNERSHIP',
    'LLP',
    'HUF',
    'INDIVIDUAL_PROFESSIONAL',
    'CHARITABLE_TRUST',
    'EDU_TRUST',
    'SECTION_8',
    'COOP_SOCIETY',
    'HOUSING_SOCIETY',
    'PVT_LTD',
    'AOP_BOI'
  ];

  availableEntities.forEach((entityKey) => {
    it(`should validate ${entityKey} template groups and ledgers`, () => {
      const registry: Record<string, EntityRegistryEntry> = JSON.parse(
        fs.readFileSync(registryPath, 'utf8')
      );
      const entry = registry[entityKey];

      const baseGroups: GroupDef[] = JSON.parse(
        fs.readFileSync(path.join(templatesDir, entry.baseGroups!), 'utf8')
      );
      const templateGroups: GroupDef[] = JSON.parse(
        fs.readFileSync(path.join(templatesDir, entry.templateGroups!), 'utf8')
      );
      const entityTemplate: EntityTemplate = JSON.parse(
        fs.readFileSync(path.join(templatesDir, entry.entityTemplate!), 'utf8')
      );
      const primaryFormat: FSFormat = JSON.parse(
        fs.readFileSync(path.join(templatesDir, entry.primaryFormat!), 'utf8')
      );

      const formatLineCodes = new Set(primaryFormat.lines.map((l) => l.lineCode));

      const allGroupNames = new Set<string>();
      baseGroups.forEach((g) => allGroupNames.add(g.name));
      templateGroups.forEach((g) => allGroupNames.add(g.name));
      entityTemplate.groups.forEach((g) => {
        expect(allGroupNames.has(g.name)).toBe(false);
        allGroupNames.add(g.name);
      });

      // Verify all entityTemplate groups have valid parents and statement lines
      for (const group of entityTemplate.groups) {
        expect(group.parent).not.toBeNull();
        expect(allGroupNames.has(group.parent!)).toBe(true);
        if (group.fsLineCode) {
          expect(formatLineCodes.has(group.fsLineCode)).toBe(true);
        }
      }

      // Verify every starter ledger points to an existing group
      const ledgerNames = new Set<string>();
      for (const ledger of entityTemplate.ledgers) {
        expect(ledger.name).toBeTruthy();
        expect(ledgerNames.has(ledger.name)).toBe(false);
        ledgerNames.add(ledger.name);

        expect(allGroupNames.has(ledger.group)).toBe(true);
      }
    });
  });
});
