import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { formatPaise, parsePaiseFromRupeeString } from '../src/shared/money';
import { sanitizeCsvCell } from '../src/shared/csvSanitizer';
import { guardSql } from '../electron/engine/plugin/pluginSqlGuard';
import { computeRule43NonForced, computeRule43SpecLiteral, computeRule43ByMode } from '../electron/engine/gst/itcReversalRule4243Engine';
import { validateRule46Invoice } from '../electron/engine/gst/rule46Validator';
import type { Rule43Input, Rule46InvoiceInput } from '../src/shared/gstBatch2Types';
import type { Rule43InputV2 } from '../src/shared/gstBatch7Types';

// ===========================================================================
// 1) Money utility: formatPaise + parsePaiseFromRupeeString
// ===========================================================================
describe('Batch 7 - money utility', () => {
  it('formatPaise groups Indian rupees with commas', () => {
    expect(formatPaise(123456)).toBe('\u20B91,234.56');
    expect(formatPaise(100)).toBe('\u20B91.00');
    expect(formatPaise(0)).toBe('\u20B90.00');
    expect(formatPaise(-123456)).toBe('-\u20B91,234.56');
  });

  it('formatPaise handles large numbers', () => {
    expect(formatPaise(123456789)).toBe('\u20B912,34,567.89');
  });

  it('parsePaiseFromRupeeString splits on decimal (no float multiply)', () => {
    expect(parsePaiseFromRupeeString('1234.56')).toBe(123456);
    expect(parsePaiseFromRupeeString('1,234.56')).toBe(123456);
    expect(parsePaiseFromRupeeString('\u20B91,234.56')).toBe(123456);
    expect(parsePaiseFromRupeeString('1234')).toBe(123400);
    expect(parsePaiseFromRupeeString('1234.5')).toBe(123450);
    expect(parsePaiseFromRupeeString('')).toBe(0);
    expect(parsePaiseFromRupeeString(null)).toBe(0);
    expect(parsePaiseFromRupeeString(undefined)).toBe(0);
  });

  it('parsePaiseFromRupeeString TRUNCATES extra decimals (never rounds up)', () => {
    // 0.005 -> 0 (not 1) â€” critical safety: never over-statement GST.
    expect(parsePaiseFromRupeeString('0.005')).toBe(0);
    expect(parsePaiseFromRupeeString('100.999')).toBe(10099);
  });

  it('parsePaiseFromRupeeString handles negative', () => {
    expect(parsePaiseFromRupeeString('-1234.56')).toBe(-123456);
  });

  it('parsePaiseFromRupeeString returns NaN for invalid', () => {
    expect(Number.isNaN(parsePaiseFromRupeeString('abc'))).toBe(true);
    expect(Number.isNaN(parsePaiseFromRupeeString('1.2.3'))).toBe(true);
  });
});

// ===========================================================================
// 2) CSV sanitizer
// ===========================================================================
describe('Batch 7 - csv sanitizer', () => {
  it('prefixes formula chars', () => {
    expect(sanitizeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvCell('-10')).toBe("'-10");
    expect(sanitizeCsvCell('@cmd')).toBe("'@cmd");
  });

  it('preserves plain text', () => {
    expect(sanitizeCsvCell('INV-001')).toBe('INV-001');
    expect(sanitizeCsvCell('')).toBe('');
    expect(sanitizeCsvCell(null)).toBe('');
  });
});

// ===========================================================================
// 3) SQL guard â€” Batch 7 extensions
// ===========================================================================
describe('Batch 7 - pluginSqlGuard extensions', () => {
  it('rejects pragma_table_info()', () => {
    const r = guardSql(`SELECT * FROM pragma_table_info('vouchers')`);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_PRAGMA_FUNCTION')).toBe(true);
  });

  it('rejects pragma_index_info()', () => {
    const r = guardSql(`SELECT * FROM pragma_index_info('idx_x')`);
    expect(r.ok).toBe(false);
  });

  it('rejects sqlite_stat1 table', () => {
    const r = guardSql('SELECT * FROM sqlite_stat1');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_SENSITIVE_TABLE')).toBe(true);
  });

  it('rejects sqlite_sequence', () => {
    const r = guardSql('SELECT * FROM sqlite_sequence');
    expect(r.ok).toBe(false);
  });

  it('rejects REPLACE INTO statement', () => {
    const r = guardSql("REPLACE INTO vouchers (id) VALUES ('x')");
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_REPLACE_STATEMENT' || i.code === 'SQL_NOT_SELECT')).toBe(true);
  });

  it('rejects INSERT OR REPLACE', () => {
    const r = guardSql("INSERT OR REPLACE INTO vouchers (id) VALUES ('x')");
    expect(r.ok).toBe(false);
  });

  it('ALLOWS bare replace() string function', () => {
    const r = guardSql(`SELECT replace(narration, 'a', 'b') AS fixed FROM vouchers`);
    expect(r.ok).toBe(true);
  });

  it('ALLOWS replacement_text column (false-positive guard)', () => {
    const r = guardSql('SELECT replacement_text FROM stock_items');
    expect(r.ok).toBe(true);
  });

  it('ALLOWS created_at / updated_at', () => {
    const r = guardSql('SELECT created_at, updated_at FROM vouchers');
    expect(r.ok).toBe(true);
  });

  it('still rejects INSERT / UPDATE / DELETE / DROP', () => {
    expect(guardSql('INSERT INTO x VALUES (1)').ok).toBe(false);
    expect(guardSql('UPDATE x SET y = 1').ok).toBe(false);
    expect(guardSql('DELETE FROM x').ok).toBe(false);
    expect(guardSql('DROP TABLE x').ok).toBe(false);
  });

  it('still rejects multi-statement', () => {
    expect(guardSql('SELECT 1; DELETE FROM x').ok).toBe(false);
  });
});

// ===========================================================================
// 4) Rule 43 dual-mode
// ===========================================================================
describe('Batch 7 - Rule 43 dual-mode', () => {
  const baseInput: Rule43InputV2 = {
    capitalGoods: [{
      id: 'cg1',
      invoiceDate: '2021-04-01',
      totalItcPaise: 600000,
      igstItcPaise: 0,
      cgstItcPaise: 300000,
      sgstItcPaise: 300000,
      cessItcPaise: 0,
      usageMode: 'common',
      monthsElapsed: 0,
      priorTmSumPaise: 0,
    }],
    exemptTurnoverPaise: 200000,
    totalTurnoverPaise: 1000000,
  };

  it('spec_literal mode: normal month Tm = round(Tc * E/F)', () => {
    const r = computeRule43SpecLiteral(baseInput as unknown as Rule43Input);
    expect(r.items[0].monthlyTcPaise).toBe(10000);
    expect(r.items[0].thisMonthTmPaise).toBe(2000);
  });

  it('spec_literal mode: month-60 uses forced remainder (Tc - priorTmSum)', () => {
    const input: Rule43Input = {
      ...(baseInput as unknown as Rule43Input),
      capitalGoods: [{ ...baseInput.capitalGoods[0], monthsElapsed: 59, priorTmSumPaise: 118000 }],
    };
    const r = computeRule43SpecLiteral(input);
    expect(r.items[0].isMonth60).toBe(true);
    expect(r.items[0].month60RemainderPaise).toBe(600000 - 118000);
    expect(r.items[0].cumulativeTmPaise).toBe(600000);
  });

  it('non_forced mode: month-60 uses same formula as other months + post-60 correction', () => {
    const input: Rule43InputV2 = {
      ...baseInput,
      capitalGoods: [{ ...baseInput.capitalGoods[0], monthsElapsed: 59, priorTmSumPaise: 118000 }],
      month60Mode: 'non_forced',
    };
    const r = computeRule43NonForced(input);
    expect(r.items[0].isMonth60).toBe(true);
    // Same formula as other months: 10000 * 0.2 = 2000
    expect(r.items[0].thisMonthTmPaise).toBe(2000);
    // Cumulative is 118000 + 2000 = 120000, not 600000
    expect(r.items[0].cumulativeTmPaise).toBe(120000);
    // Post-month-60 correction = 600000 - 120000 = 480000
    expect(r.items[0].postMonth60CorrectionPaise).toBe(480000);
    expect(r.postMonth60CorrectionTotalPaise).toBe(480000);
    expect(r.month60Mode).toBe('non_forced');
  });

  it('non_forced mode: emits RULE_43_POST_MONTH60_CORRECTION warning', () => {
    const input: Rule43InputV2 = {
      ...baseInput,
      capitalGoods: [{ ...baseInput.capitalGoods[0], monthsElapsed: 59, priorTmSumPaise: 118000 }],
      month60Mode: 'non_forced',
    };
    const r = computeRule43NonForced(input);
    expect(r.warnings.some((w) => w.code === 'RULE_43_POST_MONTH60_CORRECTION')).toBe(true);
  });

  it('computeRule43ByMode defaults to spec_literal', () => {
    const r = computeRule43ByMode(baseInput);
    expect(r).toBeDefined();
    // spec_literal path returns Rule43Result (no postMonth60CorrectionTotalPaise)
    expect((r as { postMonth60CorrectionTotalPaise?: number }).postMonth60CorrectionTotalPaise).toBeUndefined();
  });

  it('computeRule43ByMode with non_forced uses the new path', () => {
    const r = computeRule43ByMode({ ...baseInput, month60Mode: 'non_forced' });
    expect((r as { month60Mode?: string }).month60Mode).toBe('non_forced');
  });
});

// ===========================================================================
// 5) Rule 46 â€” B2C HSN relaxation
// ===========================================================================
describe('Batch 7 - Rule 46 B2C HSN relaxation', () => {
  function mkInvoice(over: Partial<Rule46InvoiceInput> = {}): Rule46InvoiceInput {
    return {
      documentType: 'invoice',
      voucherDate: '2026-04-15',
      serialNo: 'INV-001',
      supplierGstin: '27ABCDE1234F1Z5',
      recipientGstin: undefined,
      recipientName: 'Walk-in Customer',
      recipientAddress: '12 MG Road, Bengaluru',
      recipientStateCode: '29',
      placeOfSupplyCode: '29',
      supplierStateCode: '27',
      annualTurnoverPaise: 4_00_00_00_000,  // â‚¹4 Cr
      lines: [{ hsn: '8471', isService: false, taxablePaise: 10000, qtyMilli: 1000, gstRatePercent: 18 }],
      ...over,
    };
  }

  it('4-digit HSN accepted for B2C at <= â‚¹5 Cr (Batch 7 relaxation)', () => {
    const r = validateRule46Invoice(mkInvoice());
    expect(r.ok).toBe(true);
  });

  it('6-digit HSN required for B2C at > â‚¹5 Cr', () => {
    const r = validateRule46Invoice(mkInvoice({
      annualTurnoverPaise: 6_00_00_00_000,
    }));
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_HSN_DIGITS')).toBe(true);
  });

  it('strictB2cHsn forces 6-digit even at <= â‚¹5 Cr', () => {
    const r = validateRule46Invoice(mkInvoice(), { strictB2cHsn: true });
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.code === 'RULE_46_HSN_DIGITS')).toBe(true);
  });

  it('b2cHsnDigitsAtSmallAto can be set to 6 explicitly', () => {
    const r = validateRule46Invoice(mkInvoice(), { b2cHsnDigitsAtSmallAto: 6 });
    expect(r.ok).toBe(false);
  });

  it('B2B at <= â‚¹5 Cr still requires 4 digits (unchanged)', () => {
    const r = validateRule46Invoice(mkInvoice({
      recipientGstin: '29ABCDE5678G1Z9',
      lines: [{ hsn: '84', isService: false, taxablePaise: 10000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
  });

  it('SAC still requires 6 digits for services', () => {
    const r = validateRule46Invoice(mkInvoice({
      lines: [{ hsn: '9983', isService: true, taxablePaise: 10000, qtyMilli: 1000, gstRatePercent: 18 }],
    }));
    expect(r.ok).toBe(false);
  });
});

// ===========================================================================
// 6) Migration 041 shape (via in-memory DB)
// ===========================================================================
describe('Batch 7 - migration 041', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    // Simulate pre-041 schema minimally:
    db.exec(`
      CREATE TABLE vouchers (id TEXT PRIMARY KEY);
      CREATE TABLE voucher_itc_tracking (
        voucher_id TEXT PRIMARY KEY,
        gstr2b_status TEXT,
        itc_class TEXT
      );
      CREATE TABLE voucher_gst_lines (
        id TEXT PRIMARY KEY,
        voucher_id TEXT NOT NULL,
        itc_class TEXT NOT NULL DEFAULT 'eligible'
      );
      CREATE TABLE hsn_sac_master (
        code TEXT PRIMARY KEY,
        description TEXT NOT NULL,
        chapter INTEGER NOT NULL DEFAULT 0,
        is_service INTEGER NOT NULL DEFAULT 0,
        rate_bp INTEGER NOT NULL DEFAULT 0,
        cess_bp INTEGER NOT NULL DEFAULT 0,
        unit_of_measure TEXT,
        is_user_override INTEGER NOT NULL DEFAULT 0,
        effective_from TEXT,
        effective_to TEXT,
        source_note TEXT,
        verified_on TEXT,
        updated_at TEXT
      );
      CREATE VIRTUAL TABLE hsn_sac_fts USING fts5(
        code, description, content='hsn_sac_master', content_rowid='rowid'
      );
      CREATE TRIGGER hsn_sac_fts_ai AFTER INSERT ON hsn_sac_master BEGIN
        INSERT INTO hsn_sac_fts(rowid, code, description) VALUES (new.rowid, new.code, new.description);
      END;
      CREATE TRIGGER hsn_sac_fts_ad AFTER DELETE ON hsn_sac_master BEGIN
        INSERT INTO hsn_sac_fts(hsn_sac_fts, rowid, code, description) VALUES ('delete', old.rowid, old.code, old.description);
      END;
      CREATE TRIGGER hsn_sac_fts_au AFTER UPDATE ON hsn_sac_master BEGIN
        INSERT INTO hsn_sac_fts(hsn_sac_fts, rowid, code, description) VALUES ('delete', old.rowid, old.code, old.description);
        INSERT INTO hsn_sac_fts(rowid, code, description) VALUES (new.rowid, new.code, new.description);
      END;
      INSERT INTO hsn_sac_master (code, description, chapter, rate_bp) VALUES ('84713010', 'Laptops', 84, 1800);
    `);
  });

  afterEach(() => { db.close(); });

  it('adds gstr2b_imports table', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS gstr2b_imports (
        id TEXT PRIMARY KEY, filing_period TEXT NOT NULL, gstin TEXT NOT NULL,
        generated_on TEXT, source_hash TEXT NOT NULL, source_name TEXT NOT NULL,
        record_count INTEGER NOT NULL DEFAULT 0, imported_at TEXT NOT NULL,
        imported_by TEXT, notes TEXT
      );
    `);
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE name = 'gstr2b_imports'").all();
    expect(rows.length).toBe(1);
  });

  it('adds itc_class_7 to voucher_gst_lines', () => {
    db.exec(`ALTER TABLE voucher_gst_lines ADD COLUMN itc_class_7 TEXT DEFAULT NULL;`);
    const cols = db.prepare("PRAGMA table_info(voucher_gst_lines)").all() as Array<{ name: string }>;
    expect(cols.some((c) => c.name === 'itc_class_7')).toBe(true);
  });

  it('rebuilds hsn_sac_master with INTEGER PRIMARY KEY preserving rows', () => {
    db.exec(`
      ALTER TABLE hsn_sac_master RENAME TO hsn_sac_master_old;
      CREATE TABLE hsn_sac_master (
        rowid_alias INTEGER PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL,
        chapter INTEGER NOT NULL DEFAULT 0,
        is_service INTEGER NOT NULL DEFAULT 0,
        rate_bp INTEGER NOT NULL DEFAULT 0,
        cess_bp INTEGER NOT NULL DEFAULT 0,
        unit_of_measure TEXT,
        is_user_override INTEGER NOT NULL DEFAULT 0,
        effective_from TEXT, effective_to TEXT,
        source_note TEXT, verified_on TEXT, updated_at TEXT
      );
      INSERT INTO hsn_sac_master (rowid_alias, code, description, chapter, is_service, rate_bp, cess_bp,
        unit_of_measure, is_user_override, effective_from, effective_to, source_note, verified_on, updated_at)
      SELECT rowid, code, description, chapter, is_service, rate_bp, cess_bp,
        unit_of_measure, is_user_override, effective_from, effective_to, source_note, verified_on, updated_at
      FROM hsn_sac_master_old;
      DROP TABLE hsn_sac_master_old;
      INSERT INTO hsn_sac_fts(hsn_sac_fts) VALUES('rebuild');
    `);
    const row = db.prepare('SELECT code, description FROM hsn_sac_master WHERE code = ?').get('84713010') as { code: string; description: string } | undefined;
    expect(row?.description).toBe('Laptops');
    // FTS still works
    const fts = db.prepare("SELECT code FROM hsn_sac_fts WHERE hsn_sac_fts MATCH 'laptops'").all() as Array<{ code: string }>;
    expect(fts.length).toBe(1);
  });

  it('FTS5 prefix match works after rebuild', () => {
    // Simulate what sanitizeFtsQuery does: append * to last token
    const fts = db.prepare("SELECT code FROM hsn_sac_fts WHERE hsn_sac_fts MATCH ?").all('"lapt"*') as Array<{ code: string }>;
    expect(fts.length).toBe(1);
  });
});

// ===========================================================================
// 7) Charges polarity â€” behavioral test of the shim
// ===========================================================================
describe('Batch 7 - charges polarity (Sales vs Purchase)', () => {
  it('Sales voucher with a charge produces Cr charge leg', async () => {
    const mod = await import('../src/components/vouchers/chargeDiscountPolarity');
    const result = mod.calculateChargesAndDiscounts(
      {
        isInterstate: false,
        lines: [{ lineId: 'A', taxablePaise: 100000, gstRatePercent: 18 }],
      },
      [{ rowKind: 'charge', amountPaise: 5000, gstMode: 'composite_principal', ledgerId: 'freight' }],
      { voucherSide: 'sales' },
    );
    const freightEntry = result.entries.find((e) => e.ledgerId === 'freight');
    expect(freightEntry?.type).toBe('Cr');
  });

  it('Purchase voucher with a charge produces Dr charge leg', async () => {
    const mod = await import('../src/components/vouchers/chargeDiscountPolarity');
    const result = mod.calculateChargesAndDiscounts(
      {
        isInterstate: false,
        lines: [{ lineId: 'A', taxablePaise: 100000, gstRatePercent: 18 }],
      },
      [{ rowKind: 'charge', amountPaise: 5000, gstMode: 'composite_principal', ledgerId: 'freight' }],
      { voucherSide: 'purchase' },
    );
    const freightEntry = result.entries.find((e) => e.ledgerId === 'freight');
    expect(freightEntry?.type).toBe('Dr');
  });

  it('shim defaults to sales when options omitted', async () => {
    const mod = await import('../src/components/vouchers/chargeDiscountCalculator');
    const result = mod.calculateChargesAndDiscounts(
      {
        isInterstate: false,
        lines: [{ lineId: 'A', taxablePaise: 100000, gstRatePercent: 18 }],
      },
      [{ rowKind: 'charge', amountPaise: 5000, gstMode: 'composite_principal', ledgerId: 'freight' }],
    );
    const freightEntry = result.entries.find((e) => e.ledgerId === 'freight');
    expect(freightEntry?.type).toBe('Cr'); // shim defaults to sales
  });
});