import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

interface AccountGroupJson {
  name: string;
  parent: string | null;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  affectsGrossProfit: boolean;
  isSystem: boolean;
  isTemplate: boolean;
  fsLineCode: string | null;
  maturityClass: 'CURRENT' | 'NON_CURRENT' | 'NA';
}

describe('Chart of Accounts Group Templates Validation', () => {
  const baseGroupsPath = path.resolve(__dirname, '../electron/templates/coa/base_groups.json');
  const templateGroupsPath = path.resolve(__dirname, '../electron/templates/coa/template_groups.json');
  const schemaPath = path.resolve(__dirname, '../electron/templates/schemas/account_group.schema.json');

  it('template JSON files and schema exist', () => {
    expect(fs.existsSync(baseGroupsPath)).toBe(true);
    expect(fs.existsSync(templateGroupsPath)).toBe(true);
    expect(fs.existsSync(schemaPath)).toBe(true);
  });

  it('base_groups.json contains exactly 28 standard Tally groups', () => {
    const raw = fs.readFileSync(baseGroupsPath, 'utf-8');
    const baseGroups: AccountGroupJson[] = JSON.parse(raw);

    expect(baseGroups).toHaveLength(28);

    const primary = baseGroups.filter(g => g.parent === null);
    const subGroups = baseGroups.filter(g => g.parent !== null);

    expect(primary).toHaveLength(15);
    expect(subGroups).toHaveLength(13);

    const primaryNames = new Set(primary.map(g => g.name));

    // Ensure all 15 standard primary names exist
    const expectedPrimary = [
      'Branch / Divisions',
      'Capital Account',
      'Current Assets',
      'Current Liabilities',
      'Direct Expenses',
      'Direct Incomes',
      'Fixed Assets',
      'Indirect Expenses',
      'Indirect Incomes',
      'Investments',
      'Loans (Liability)',
      'Misc. Expenses (Asset)',
      'Purchase Accounts',
      'Sales Accounts',
      'Suspense A/c'
    ];

    for (const pName of expectedPrimary) {
      expect(primaryNames.has(pName)).toBe(true);
    }

    // Ensure all 13 standard sub-groups exist
    const subGroupNames = new Set(subGroups.map(g => g.name));
    const expectedSubGroups = [
      'Bank Accounts',
      'Bank OD A/c',
      'Cash-in-Hand',
      'Deposits (Asset)',
      'Duties & Taxes',
      'Loans & Advances (Asset)',
      'Provisions',
      'Reserves & Surplus',
      'Secured Loans',
      'Stock-in-Hand',
      'Sundry Creditors',
      'Sundry Debtors',
      'Unsecured Loans'
    ];

    for (const sName of expectedSubGroups) {
      expect(subGroupNames.has(sName)).toBe(true);
    }

    // Check all sub-groups point to an existing parent in base_groups
    const allBaseNames = new Set(baseGroups.map(g => g.name));
    for (const g of subGroups) {
      expect(allBaseNames.has(g.parent!)).toBe(true);
    }
  });

  it('all 28 base groups have valid natures, flags, and statement lines', () => {
    const baseGroups: AccountGroupJson[] = JSON.parse(fs.readFileSync(baseGroupsPath, 'utf-8'));

    for (const g of baseGroups) {
      expect(['Asset', 'Liability', 'Income', 'Expense']).toContain(g.nature);
      expect(g.isSystem).toBe(true);
      expect(g.isTemplate).toBe(false);
      expect(['CURRENT', 'NON_CURRENT', 'NA']).toContain(g.maturityClass);

      // Only Suspense A/c is unmapped by design
      if (g.name === 'Suspense A/c') {
        expect(g.fsLineCode).toBeNull();
      } else {
        expect(g.fsLineCode).toBeTruthy();
        expect(typeof g.fsLineCode).toBe('string');
      }
    }
  });

  it('template_groups.json contains the 18 extra sub-groups', () => {
    const baseGroups: AccountGroupJson[] = JSON.parse(fs.readFileSync(baseGroupsPath, 'utf-8'));
    const templateGroups: AccountGroupJson[] = JSON.parse(fs.readFileSync(templateGroupsPath, 'utf-8'));

    expect(templateGroups).toHaveLength(18);

    const allBaseNames = new Set(baseGroups.map(g => g.name));

    for (const tg of templateGroups) {
      expect(tg.isSystem).toBe(false);
      expect(tg.isTemplate).toBe(true);
      expect(tg.parent).toBeTruthy();
      expect(allBaseNames.has(tg.parent!)).toBe(true);
      expect(tg.fsLineCode).toBeTruthy();
      expect(['Asset', 'Liability', 'Income', 'Expense']).toContain(tg.nature);
    }
  });

  it('has zero cyclic dependencies among parent groups', () => {
    const baseGroups: AccountGroupJson[] = JSON.parse(fs.readFileSync(baseGroupsPath, 'utf-8'));
    const templateGroups: AccountGroupJson[] = JSON.parse(fs.readFileSync(templateGroupsPath, 'utf-8'));
    const allGroups = [...baseGroups, ...templateGroups];

    const parentMap = new Map<string, string | null>();
    allGroups.forEach(g => parentMap.set(g.name, g.parent));

    for (const g of allGroups) {
      const visited = new Set<string>();
      let curr = g.name;

      while (curr) {
        expect(visited.has(curr)).toBe(false); // cycle check
        visited.add(curr);
        curr = parentMap.get(curr) || '';
      }
    }
  });
});
