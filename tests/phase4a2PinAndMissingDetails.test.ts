/**
 * LekhaPro: Phase 4A-2 — PIN Code Validation, Migration 051, Backup/Restore,
 * CSV/XML Import, and Fix Missing Details Scanner Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { saveCompanySettingsQuery, getCompanySettingsQuery } from '../electron/db/queries/companyQueries';
import { insertLedgerQuery, getLedgerByIdQuery } from '../electron/db/queries/ledgerQueries';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import { syncSettingsFromTallyProfile, upsertParsedLedger } from '../electron/engine/tallyImportHelpers';
import { parseSpreadsheetText, autoDetectColumnMap, buildBundleFromSpreadsheet } from '../src/services/spreadsheetImportParser';
import {
  findMissingEinvoiceDetails,
  validateGstinAndStateMatch,
  validateIndianPinCode
} from '../src/shared/pinCodeValidator';

describe('Phase 4A-2: PIN Code, City, Migration 051, Backup/Restore & Import', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p4a2_'));
    dbPath = path.join(tempDir, 'Test4A2.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('validates 6-digit PIN codes, state prefix matching, Goa 403xxx rule, and Export 999999', () => {
    expect(validateIndianPinCode('560102', '29').valid).toBe(true);
    expect(validateIndianPinCode('56010', '29').valid).toBe(false);
    expect(validateIndianPinCode('400001', '29').valid).toBe(false);
    expect(validateIndianPinCode('403001', '30').valid).toBe(true);
    expect(validateIndianPinCode('403001', '27').valid).toBe(false);
    expect(validateIndianPinCode('999999', '96').valid).toBe(true);
    expect(validateIndianPinCode('999999', '29').valid).toBe(false);

    expect(validateGstinAndStateMatch('29AACCT3705E1Z5', '29').valid).toBe(true);
    expect(validateGstinAndStateMatch('29AACCT3705E1Z5', '27').valid).toBe(false);
  });

  it('persists city and pincode on company settings & party ledgers and preserves them across backup & restore', async () => {
    saveCompanySettingsQuery(db, {
      id: 'current',
      company_name: 'Surabhi Hardwares Pvt Ltd',
      gstin: '29AACCT3705E1Z5',
      state: 'Karnataka',
      state_code: '29',
      city: 'Bengaluru',
      pincode: '560102',
      address: 'No 24 HSR Layout',
      financial_year_start: '2026-04-01',
      financial_year_end: '2027-03-31',
      books_beginning_from: '2026-04-01',
      base_currency_symbol: '₹'
    });

    insertLedgerQuery(db, {
      id: 'led_kiran',
      name: 'Kiran Enterprises',
      group_id: 'grp_sundry_debtors',
      opening_balance_paise: 0,
      opening_balance_type: 'Dr',
      is_bank_or_cash: 0,
      is_tax_ledger: 0,
      gstin: '29AAFFC8126N1ZZ',
      state: 'Karnataka',
      state_code: '29',
      city: 'Bengaluru',
      pincode: '560003',
      address: 'No 18 12th Cross',
      is_active: 1
    });

    const bak = await createCompanyBackup(db, {
      companyFilePath: dbPath,
      destinationDir: path.join(tempDir, 'backups'),
      companyName: 'Surabhi'
    });
    expect(bak.success).toBe(true);

    db.prepare('UPDATE settings SET pincode = NULL, city = NULL').run();
    db.prepare('UPDATE ledgers SET pincode = NULL, city = NULL WHERE id = ?').run('led_kiran');
    db.close();

    const restored = await restoreCompanyBackup(bak.backupFilePath, dbPath);
    expect(restored.success).toBe(true);

    db = new Database(dbPath) as unknown as SqliteDatabase;
    const comp = getCompanySettingsQuery(db);
    const led = getLedgerByIdQuery(db, 'led_kiran');
    expect(comp?.city).toBe('Bengaluru');
    expect(comp?.pincode).toBe('560102');
    expect(led?.city).toBe('Bengaluru');
    expect(led?.pincode).toBe('560003');
  });

  it('imports party CSV/Excel WITH and WITHOUT City/PIN columns and syncs Tally XML profiles', () => {
    const csvWithPin = parseSpreadsheetText(
      'Party Name,Account Group,GSTIN,State,City,PIN Code,Address\nAlpha Traders,Sundry Debtors,29ABCDE1234F1Z5,Karnataka,Mysuru,570001,MG Road'
    );
    const map1 = autoDetectColumnMap(csvWithPin.headers, 'ledgers');
    const b1 = buildBundleFromSpreadsheet(csvWithPin, 'ledgers', map1);
    expect(b1.ledgers[0].city).toBe('Mysuru');
    expect(b1.ledgers[0].pincode).toBe('570001');

    const csvWithoutPin = parseSpreadsheetText(
      'Party Name,Account Group,GSTIN,State\nBeta Traders,Sundry Debtors,27AABCU9603R1ZM,Maharashtra'
    );
    const map2 = autoDetectColumnMap(csvWithoutPin.headers, 'ledgers');
    const b2 = buildBundleFromSpreadsheet(csvWithoutPin, 'ledgers', map2);
    expect(b2.ledgers[0].pincode).toBeUndefined();

    syncSettingsFromTallyProfile(db, { name: 'XML Co', state: 'Karnataka', gstin: '29AACCT3705E1Z5', pincode: '560001', address: 'MG Road' });
    expect(getCompanySettingsQuery(db)?.pincode).toBe('560001');

    upsertParsedLedger(db, b1.ledgers[0], null);
    const saved = db.prepare("SELECT city, pincode FROM ledgers WHERE name = 'Alpha Traders'").get() as any;
    expect(saved).toEqual({ city: 'Mysuru', pincode: '570001' });
  });

  it('flags missing PIN/City/Address/GSTIN without ever guessing or auto-filling values', () => {
    const missing = findMissingEinvoiceDetails({
      company: { id: 'current', name: 'Demo Co', gstin: '29AACCT3705E1Z5', address: 'HSR', city: '', pinCode: '', stateCode: '29' },
      ledgers: [
        { id: 'l1', name: 'Incomplete Party', groupName: 'Sundry Debtors', gstin: '', address: '', city: '', pinCode: '', stateCode: '29' },
        { id: 'l2', name: 'Complete Party', groupName: 'Sundry Debtors', gstin: '29AAFFC8126N1ZZ', address: '12th Cross', city: 'Bengaluru', pinCode: '560003', stateCode: '29' }
      ]
    });
    expect(missing.length).toBe(2);
    expect(missing[0].entityKind).toBe('company');
    expect(missing[0].missingFields).toContain('City / Location');
    expect(missing[0].missingFields).toContain('6-digit PIN Code');
    expect(missing[1].id).toBe('l1');
  });
});
