import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

interface FSLine {
  lineCode: string;
  label: string;
  parentLineCode: string | null;
  section: string;
  sortOrder: number;
  noteNo: string | null;
  formula: string | null;
}

interface FSFormat {
  formatCode: string;
  name: string;
  version: string;
  sourceNote?: string;
  lines: FSLine[];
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

describe('Financial Statement Format Definitions', () => {
  const formatsDir = path.resolve(__dirname, '../electron/templates/formats');
  const coaDir = path.resolve(__dirname, '../electron/templates/coa');

  const icaiFormatPath = path.join(formatsDir, 'icai_nce.json');
  const tallyFormatPath = path.join(formatsDir, 'tally_tformat.json');
  const baseGroupsPath = path.join(coaDir, 'base_groups.json');
  const templateGroupsPath = path.join(coaDir, 'template_groups.json');

  it('should load and validate ICAI Non-Corporate Entities format (icai_nce.json)', () => {
    expect(fs.existsSync(icaiFormatPath)).toBe(true);
    const data: FSFormat = JSON.parse(fs.readFileSync(icaiFormatPath, 'utf8'));

    expect(data.formatCode).toBe('ICAI_NCE');
    expect(data.name).toBeDefined();
    expect(Array.isArray(data.lines)).toBe(true);
    expect(data.lines.length).toBeGreaterThan(20);

    const lineCodes = new Set<string>();
    const validSections = new Set([
      'BS_LIABILITY',
      'BS_ASSET',
      'PL_INCOME',
      'PL_EXPENSE',
      'PL_APPROPRIATION'
    ]);

    for (const line of data.lines) {
      expect(line.lineCode).toBeTruthy();
      expect(lineCodes.has(line.lineCode)).toBe(false);
      lineCodes.add(line.lineCode);

      expect(line.label).toBeTruthy();
      expect(validSections.has(line.section)).toBe(true);
      expect(typeof line.sortOrder).toBe('number');
    }

    // Check parent line references
    for (const line of data.lines) {
      if (line.parentLineCode !== null) {
        expect(lineCodes.has(line.parentLineCode)).toBe(true);
      }
    }

    // Check formula line code references
    for (const line of data.lines) {
      if (line.formula) {
        const tokens = line.formula
          .split(/[\s+\-*/()]+/)
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && isNaN(Number(t)));
        for (const token of tokens) {
          expect(lineCodes.has(token)).toBe(true);
        }
      }
    }
  });

  it('should validate that all base and template groups map to valid ICAI lines', () => {
    const icaiData: FSFormat = JSON.parse(fs.readFileSync(icaiFormatPath, 'utf8'));
    const lineCodes = new Set(icaiData.lines.map((l) => l.lineCode));

    const baseGroups: GroupDef[] = JSON.parse(fs.readFileSync(baseGroupsPath, 'utf8'));
    const templateGroups: GroupDef[] = JSON.parse(fs.readFileSync(templateGroupsPath, 'utf8'));

    for (const g of baseGroups) {
      if (g.name === 'Suspense A/c') {
        expect(g.fsLineCode).toBeNull();
      } else {
        expect(g.fsLineCode).not.toBeNull();
        expect(lineCodes.has(g.fsLineCode!)).toBe(true);
      }
    }

    for (const g of templateGroups) {
      expect(g.fsLineCode).not.toBeNull();
      expect(lineCodes.has(g.fsLineCode!)).toBe(true);
    }
  });

  it('should load and validate Tally T-Format (tally_tformat.json)', () => {
    expect(fs.existsSync(tallyFormatPath)).toBe(true);
    const data: FSFormat = JSON.parse(fs.readFileSync(tallyFormatPath, 'utf8'));

    expect(data.formatCode).toBe('TALLY_TFORMAT');
    expect(data.name).toBeDefined();
    expect(Array.isArray(data.lines)).toBe(true);

    const lineCodes = new Set<string>();
    const validSections = new Set([
      'BS_LIABILITY',
      'BS_ASSET',
      'PL_INCOME',
      'PL_EXPENSE'
    ]);

    for (const line of data.lines) {
      expect(line.lineCode).toBeTruthy();
      expect(lineCodes.has(line.lineCode)).toBe(false);
      lineCodes.add(line.lineCode);

      expect(line.label).toBeTruthy();
      expect(validSections.has(line.section)).toBe(true);
      expect(typeof line.sortOrder).toBe('number');
    }

    // Check parent references
    for (const line of data.lines) {
      if (line.parentLineCode !== null) {
        expect(lineCodes.has(line.parentLineCode)).toBe(true);
      }
    }

    // Check formula tokens
    for (const line of data.lines) {
      if (line.formula) {
        const tokens = line.formula
          .split(/[\s+\-*/()]+/)
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && isNaN(Number(t)));
        for (const token of tokens) {
          expect(lineCodes.has(token)).toBe(true);
        }
      }
    }
  });

  const newFormats = [
    { file: 'trust_ie.json', code: 'TRUST_IE' },
    { file: 'society.json', code: 'SOCIETY_COOP' },
    { file: 'schedule3.json', code: 'SCHEDULE_III' }
  ];

  newFormats.forEach(({ file, code }) => {
    it(`should load and validate statement format (${file})`, () => {
      const filePath = path.join(formatsDir, file);
      expect(fs.existsSync(filePath)).toBe(true);
      const data: FSFormat = JSON.parse(fs.readFileSync(filePath, 'utf8'));

      expect(data.formatCode).toBe(code);
      expect(data.name).toBeDefined();
      expect(Array.isArray(data.lines)).toBe(true);
      expect(data.lines.length).toBeGreaterThan(15);

      const lineCodes = new Set<string>();
      const validSections = new Set([
        'BS_LIABILITY',
        'BS_ASSET',
        'PL_INCOME',
        'PL_EXPENSE',
        'PL_APPROPRIATION'
      ]);

      for (const line of data.lines) {
        expect(line.lineCode).toBeTruthy();
        expect(lineCodes.has(line.lineCode)).toBe(false);
        lineCodes.add(line.lineCode);

        expect(line.label).toBeTruthy();
        expect(validSections.has(line.section)).toBe(true);
        expect(typeof line.sortOrder).toBe('number');
      }

      for (const line of data.lines) {
        if (line.parentLineCode !== null) {
          expect(lineCodes.has(line.parentLineCode)).toBe(true);
        }
        if (line.formula) {
          const tokens = line.formula
            .split(/[\s+\-*/()]+/)
            .map((t) => t.trim())
            .filter((t) => t.length > 0 && isNaN(Number(t)));
          for (const token of tokens) {
            expect(lineCodes.has(token)).toBe(true);
          }
        }
      }
    });
  });
});
