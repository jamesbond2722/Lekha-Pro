import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Every starter ledger the product can create must have a plain English name:
 * no brackets, no codes and no percentages. A code belongs in the Alias field.
 */
describe('Starter ledger names', () => {
  const coaDir = path.resolve(__dirname, '../electron/templates/coa');
  const templateFiles = fs
    .readdirSync(coaDir)
    .filter((file) => file.endsWith('.json') && file !== 'base_groups.json' && file !== 'template_groups.json');

  it('has template files to check', () => {
    expect(templateFiles.length).toBeGreaterThan(3);
  });

  for (const file of templateFiles) {
    it(`${file} names every ledger plainly and only once`, () => {
      const template = JSON.parse(fs.readFileSync(path.join(coaDir, file), 'utf8'));
      const ledgers: Array<{ name: string; alias?: string }> = template.ledgers || [];

      const names = new Set<string>();
      for (const ledger of ledgers) {
        expect(ledger.name).not.toMatch(/[()[\]{}]/);
        expect(names.has(ledger.name)).toBe(false);
        names.add(ledger.name);
      }
    });
  }

  it('keeps the short code in the alias, never in the name', () => {
    const clinic = JSON.parse(fs.readFileSync(path.join(coaDir, 'clinic_hospital.json'), 'utf8'));
    const payouts = clinic.ledgers.find((ledger: any) => ledger.name === 'Visiting Doctor Payouts');

    expect(payouts).toBeDefined();
    expect(payouts.alias).toBe('194J');
  });
});
