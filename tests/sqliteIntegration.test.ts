import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { executeNamedQuery } from '../electron/db/queries';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import { 
  seedSqliteDatabaseIfEmpty, 
  loadApplicationData, 
  loadDataSync 
} from '../src/services/storage';

describe('SQLite App Integration (Zero localStorage)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_integration_db');
  const testDbPath = path.join(testDir, 'Integration_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }

    openCompanyDatabase(testDbPath, migrationsDir);

    // Mock window.lekhaDb pointing to our test SQLite instance
    (global as any).window = {
      lekhaDb: {
        getDefaultCompanyPath: async () => ({ success: true, filePath: testDbPath }),
        openCompany: async (p: string) => openCompanyDatabase(p, migrationsDir),
        closeCompany: async () => closeCompanyDatabase(),
        query: async (queryName: string, params: any) => {
          const db = getCompanyDb();
          return executeNamedQuery(db, queryName, params);
        },
        postVoucher: async (input: any) => {
          const db = getCompanyDb();
          return postVoucher(db, input);
        },
        cancelVoucher: async (id: string, reason: string) => {
          const db = getCompanyDb();
          return cancelVoucher(db, id, reason);
        }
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
        // Ignore file lock
      }
    }
  });

  it('migrates seed data into SQLite on first run when database is empty', async () => {
    const db = (global as any).window.lekhaDb;
    await seedSqliteDatabaseIfEmpty(db);

    const ledgers = await db.query('ledger:getAll');
    expect(ledgers.length).toBeGreaterThan(0);

    const vouchers = await db.query('voucher:getAll');
    expect(vouchers.length).toBeGreaterThan(0);
  });

  it('loads entire application data directly from SQLite without touching localStorage', async () => {
    const data = await loadApplicationData();

    expect(data.companies.length).toBe(1);
    expect(data.companies[0].name).toBe('Apex Infotech Solutions Pvt Ltd');
    expect(data.ledgers.length).toBeGreaterThan(0);
    expect(data.vouchers.length).toBeGreaterThan(0);

    // Verify localStorage.clear() does not wipe SQLite data
    (global as any).window.localStorage.clear();

    const dataAfterClear = await loadApplicationData();
    expect(dataAfterClear.vouchers.length).toBe(data.vouchers.length);
    expect(dataAfterClear.ledgers.length).toBe(data.ledgers.length);
  });
});
