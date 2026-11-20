import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { 
  seedCompanyDatabase, 
  insertGroupQuery, 
  updateGroupQuery, 
  deleteGroupQuery,
  insertLedgerQuery 
} from '../electron/db/queries';
import { 
  resolveLedgerBaseLineCode, 
  resolveGroupLineCode 
} from '../electron/engine/statementMapping';
import { getStatementLineDisplay } from '../src/utils/statementLines';

describe('Enforce Statement Mapping in Groups and Ledgers (Task A9)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_enforce_db');
  const dbPath = path.join(testDir, `enforce_test_${Date.now()}.lekha`);

  beforeEach(() => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it('auto-inherits parent statement line when creating a sub-group', () => {
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Enforce Test Co',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Test Owner'
    });

    const db = new Database(dbPath);
    try {
      // 1. Find Current Assets group
      const currAssets = db.prepare("SELECT * FROM account_groups WHERE name = 'Current Assets'").get() as any;
      expect(currAssets.fs_line_code).toBe('BS.A.C.OTH');

      // 2. Insert new sub-group under Current Assets without explicit fs_line_code
      const newGroup = insertGroupQuery(db, {
        id: 'grp_north_assets',
        name: 'North Region Current Assets',
        parent_group_id: currAssets.id,
        nature: 'Asset'
      });

      // Auto-inherited from parent
      expect(newGroup.fs_line_code).toBe('BS.A.C.OTH');

      // 3. Insert ledger under the new sub-group
      const newLedger = insertLedgerQuery(db, {
        id: 'led_north_cash',
        name: 'North Branch Petty Cash',
        group_id: newGroup.id,
        opening_balance_paise: 500000,
        opening_balance_type: 'Dr',
        is_active: 1
      });

      // Mapping engine resolves ledger to the group's inherited line
      const groupsMap = new Map<string, any>();
      const allGroups = db.prepare('SELECT * FROM account_groups').all() as any[];
      allGroups.forEach((g) => groupsMap.set(g.id, g));

      const resolvedLine = resolveLedgerBaseLineCode(
        { id: newLedger.id, name: newLedger.name, group_id: newLedger.group_id },
        groupsMap
      );
      expect(resolvedLine).toBe('BS.A.C.OTH');

      // 4. Update the group's statement line -> ledger mapping follows
      updateGroupQuery(db, {
        id: newGroup.id,
        fs_line_code: 'BS.A.C.CASH'
      });

      // Refresh map
      const updatedGroups = db.prepare('SELECT * FROM account_groups').all() as any[];
      groupsMap.clear();
      updatedGroups.forEach((g) => groupsMap.set(g.id, g));

      const updatedResolvedLine = resolveLedgerBaseLineCode(
        { id: newLedger.id, name: newLedger.name, group_id: newLedger.group_id },
        groupsMap
      );
      expect(updatedResolvedLine).toBe('BS.A.C.CASH');

      // 5. Deleting a group with child ledgers must be blocked
      expect(() => deleteGroupQuery(db, newGroup.id)).toThrow(/contains ledgers/i);
    } finally {
      db.close();
    }
  });

  it('generates friendly human-readable line display strings for forms', () => {
    expect(getStatementLineDisplay('BS.A.C.TR')).toBe(
      'Balance Sheet as: (c) Trade receivables'
    );
    expect(getStatementLineDisplay('BS.L.C.TP.MSME')).toBe(
      'Balance Sheet as: (b)(A) Trade payables: Dues of MSME'
    );
    expect(getStatementLineDisplay('PL.I.REV')).toBe(
      'Profit & Loss as: I Revenue from operations'
    );
    expect(getStatementLineDisplay(null)).toBeNull();
  });
});
