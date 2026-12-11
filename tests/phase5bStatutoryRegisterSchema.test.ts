import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import Ajv from 'ajv';

describe('Phase 5B: Website Statutory Master Register & JSON Schemas', () => {
  it('validates statutory_register.template.json cleanly against statutory_pack.schema.json', () => {
    const schemaRaw = fs.readFileSync(
      path.resolve('electron/templates/statutory/statutory_pack.schema.json'),
      'utf8',
    );
    const templateRaw = fs.readFileSync(
      path.resolve('electron/templates/statutory/statutory_register.template.json'),
      'utf8',
    );

    const schema = JSON.parse(schemaRaw);
    const template = JSON.parse(templateRaw);

    const ajv = new Ajv({ allErrors: true });
    const validate = ajv.compile(schema);
    const valid = validate(template);

    expect(validate.errors).toBeNull();
    expect(valid).toBe(true);
    expect(template.entries.length).toBeGreaterThanOrEqual(20);
  });

  it('ensures every register entry specifies legalReference, unit, and linkedTargets', () => {
    const template = JSON.parse(
      fs.readFileSync(
        path.resolve('electron/templates/statutory/statutory_register.template.json'),
        'utf8',
      ),
    ) as { entries: Array<Record<string, unknown>> };

    const seenKeys = new Set<string>();
    for (const entry of template.entries) {
      expect(typeof entry.key).toBe('string');
      expect(seenKeys.has(String(entry.key))).toBe(false);
      seenKeys.add(String(entry.key));
      expect(String(entry.legalReference || '').length).toBeGreaterThan(3);
      expect(String(entry.unit || '').length).toBeGreaterThan(0);
      expect(Array.isArray(entry.linkedTargets)).toBe(true);
    }
  });

  it('includes website team register documentation with CA confirmation tags', () => {
    const doc = fs.readFileSync(
      path.resolve('docs/03_LekhaPro_Statutory_Master_Register.md'),
      'utf8',
    );
    expect(doc).toContain('HARD-CODED, must move to the register');
    expect(doc).toContain('needs CA confirmation');
    expect(doc).toContain('tax.dep.block.plant_machinery_bp');
  });
});
