import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { executeNamedQuery } from '../electron/db/queries';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { loadApplicationData } from '../src/services/storage';

/**
 * Proves the renderer data path: a real company file is created, opened and
 * then loaded through the same narrow bridge the screens use. No seed/sample
 * rows are involved — the company is empty except for its charter of accounts.
 */
describe('SQLite App Integration (Zero localStorage)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_integration_db');
  const testDbPath = path.join(testDir, 'Integration_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');
  const templatesDir = path.resolve(__dirname, '../electron/templates');

  beforeAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });

    seedCompanyDatabase({
      filePath: testDbPath,
      companyName: 'Integration Test Traders',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      booksBeginningFrom: '2026-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Test Owner',
      templatesDir,
      migrationsDir
    });

    // Bridge stub with the same shapes as electron/preload.cjs:
    // `query` resolves to data, file methods keep the { success } envelope.
    (global as any).window = {
      electronAPI: { isElectron: true },
      lekhaDb: {
        getDefaultCompanyPath: async () => ({ success: true, filePath: testDbPath }),
        listCompanies: async () => ({
          success: true,
          companies: [{ id: 'c1', name: 'Integration Test Traders', filePath: testDbPath, fileName: 'Integration_Test.lekha' }]
        }),
        openCompany: async (p: string) => openCompanyDatabase(p, migrationsDir),
        closeCompany: async () => closeCompanyDatabase(),
        query: async (queryName: string, params: any) => {
          const db = getCompanyDb();
          const res = executeNamedQuery(db, queryName, params);
          return res;
        },
        postVoucher: async (input: any) => postVoucher(getCompanyDb(), input),
        cancelVoucher: async (id: string, reason: string) =>
          cancelVoucher(getCompanyDb(), id, reason)
      },
      localStorage: {
        getItem: () => {
          throw new Error('Rule 8 Violation: localStorage.getItem must not be called!');
        },
        setItem: () => {
          throw new Error('Rule 8 Violation: localStorage.setItem must not be called!');
        },
        clear: () => {}
      }
    };
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) {
      try {
        fs.rmSync(testDir, { recursive: true, force: true });
      } catch {
        // Ignore temporary Windows file lock
      }
    }
  });

  it('loads the company chart of accounts from a real company file', async () => {
    const data = await loadApplicationData();

    expect(data.companies.length).toBeGreaterThan(0);
    expect(data.companies[0].name).toBe('Integration Test Traders');
    expect(data.groups.length).toBeGreaterThanOrEqual(28);
    expect(data.ledgers.length).toBeGreaterThan(0);
    expect(data.vouchers).toHaveLength(0);
    expect(data.stockItems).toHaveLength(0);
  });

  it('does not touch localStorage while loading', async () => {
    const data = await loadApplicationData();
    (global as any).window.localStorage.clear();
    const again = await loadApplicationData();

    expect(again.companies.length).toBe(data.companies.length);
    expect(again.ledgers.length).toBe(data.ledgers.length);
  });

  it('throws a clear error instead of returning empty data when the bridge is missing', async () => {
    const saved = (global as any).window;
    (global as any).window = { electronAPI: { isElectron: true } };

    await expect(loadApplicationData()).rejects.toThrow(/database bridge is not available/i);

    (global as any).window = saved;
  });
});
