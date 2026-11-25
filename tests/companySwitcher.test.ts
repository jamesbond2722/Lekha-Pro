import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { seedCompanyDatabase } from '../electron/db/queries';
import { listCompanyFiles } from '../electron/db/queries/companyListQuery';
import { filterCompanies } from '../src/shared/companyFilter';

const testDir = path.resolve(__dirname, '../temp_test_switcher');

function seed(fileName: string, companyName: string, gstin: string): string {
  const filePath = path.join(testDir, fileName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  seedCompanyDatabase({
    filePath,
    companyName,
    state: 'Maharashtra',
    stateCode: '27',
    financialYearStart: '2025-04-01',
    financialYearEnd: '2026-03-31',
    booksBeginningFrom: '2025-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    proprietorName: 'Ramesh Patel',
    gstin
  } as any);

  return filePath;
}

describe('Company switcher', () => {
  let alphaPath = '';
  let betaPath = '';

  beforeAll(() => {
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });

    alphaPath = seed('alpha_file.lekha', 'Alpha Traders', '27ABCDE1234F1Z5');
    betaPath = seed('beta_file.lekha', 'Beta Textiles', '24ABCDE1234F1Z5');

    // A damaged file must still appear, marked unreadable.
    const brokenPath = path.join(testDir, 'broken_file.lekha');
    fs.writeFileSync(brokenPath, 'not a database');
    fs.writeFileSync(path.join(testDir, 'notes.txt'), 'ignore me');

    // Make the order predictable: Alpha is the most recent, the damaged file the oldest.
    fs.utimesSync(alphaPath, new Date('2026-01-02T10:00:00Z'), new Date('2026-01-02T10:00:00Z'));
    fs.utimesSync(betaPath, new Date('2026-01-01T10:00:00Z'), new Date('2026-01-01T10:00:00Z'));
    fs.utimesSync(brokenPath, new Date('2025-12-31T10:00:00Z'), new Date('2025-12-31T10:00:00Z'));
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('shows the name typed when the company was created, not the file name', () => {
    const companies = listCompanyFiles(testDir);
    const alpha = companies.find((c) => c.fileName === 'alpha_file.lekha');

    expect(alpha?.name).toBe('Alpha Traders');
    expect(alpha?.gstin).toBe('27ABCDE1234F1Z5');
    expect(alpha?.financialYearStart).toBe('2025-04-01');
    expect(alpha?.readable).toBe(true);
  });

  it('lists the most recent company first', () => {
    const companies = listCompanyFiles(testDir);

    expect(companies[0].fileName).toBe('alpha_file.lekha');
  });

  it('lists only company files', () => {
    const companies = listCompanyFiles(testDir);

    expect(companies.map((c) => c.fileName)).not.toContain('notes.txt');
    expect(companies).toHaveLength(3);
  });

  it('keeps a damaged file in the list so the owner can see it', () => {
    const broken = listCompanyFiles(testDir).find((c) => c.fileName === 'broken_file.lekha');

    expect(broken).toBeDefined();
    expect(broken?.readable).toBe(false);
    expect(broken?.name).toBe('broken file');
  });

  it('returns nothing for a folder that does not exist', () => {
    expect(listCompanyFiles(path.join(testDir, 'missing'))).toEqual([]);
  });
});

describe('Typing to find a company', () => {
  const companies = [
    { id: '1', name: 'Alpha Traders', gstin: '27ABCDE1234F1Z5', fileName: 'alpha.lekha' },
    { id: '2', name: 'Beta Textiles', gstin: null, fileName: 'beta_mills.lekha' }
  ];

  it('finds by name, ignoring capitals', () => {
    expect(filterCompanies(companies, 'beta').map((c) => c.id)).toEqual(['2']);
    expect(filterCompanies(companies, 'ALPHA').map((c) => c.id)).toEqual(['1']);
  });

  it('finds by GSTIN and by file name', () => {
    expect(filterCompanies(companies, '27abcde').map((c) => c.id)).toEqual(['1']);
    expect(filterCompanies(companies, 'mills').map((c) => c.id)).toEqual(['2']);
  });

  it('shows everything for an empty search', () => {
    expect(filterCompanies(companies, '   ')).toHaveLength(2);
    expect(filterCompanies(companies, '')).toHaveLength(2);
  });

  it('shows nothing when nothing matches', () => {
    expect(filterCompanies(companies, 'zzz')).toEqual([]);
  });
});
