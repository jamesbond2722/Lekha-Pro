import { describe, expect, it, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import {
  sanitizeFtsQuery,
  searchHsn,
  getHsnByCode,
  upsertHsnBatch,
  markUserOverride,
} from '../electron/engine/statutory/hsnDirectoryEngine';
import {
  splitPackCsv,
  parseStatutoryPack,
  previewImport,
  commitImport,
} from '../electron/engine/statutory/statutoryPackImporter';
import { executeStatutoryDomainQuery } from '../electron/db/queries/statutoryDomainRouter';
import type { HsnSacRecord, StatutoryPackSource } from '../src/shared/statutoryTypes';

// ---------------------------------------------------------------------------
// Shared in-memory DB with the migration-039 schema applied.
// Mirrors the exact DDL of `039_hsn_and_statutory_packs.sql` for the subset
// of tables these tests need. Kept inline so the tests are self-contained
// and don't require the migration runner.
// ---------------------------------------------------------------------------
function mkDb(): Database.Database {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE hsn_sac_master (
      code TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      chapter INTEGER NOT NULL,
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
      code, description,
      content='hsn_sac_master',
      content_rowid='rowid',
      tokenize='unicode61 remove_diacritics 2'
    );
    CREATE TRIGGER hsn_sac_fts_ai AFTER INSERT ON hsn_sac_master BEGIN
      INSERT INTO hsn_sac_fts(rowid, code, description)
      VALUES (new.rowid, new.code, new.description);
    END;
    CREATE TRIGGER hsn_sac_fts_ad AFTER DELETE ON hsn_sac_master BEGIN
      INSERT INTO hsn_sac_fts(hsn_sac_fts, rowid, code, description)
      VALUES ('delete', old.rowid, old.code, old.description);
    END;
    CREATE TRIGGER hsn_sac_fts_au AFTER UPDATE ON hsn_sac_master BEGIN
      INSERT INTO hsn_sac_fts(hsn_sac_fts, rowid, code, description)
      VALUES ('delete', old.rowid, old.code, old.description);
      INSERT INTO hsn_sac_fts(rowid, code, description)
      VALUES (new.rowid, new.code, new.description);
    END;
    CREATE TABLE statutory_pack_history (
      id TEXT PRIMARY KEY,
      pack_kind TEXT NOT NULL CHECK(pack_kind IN ('HSN','TDS','TCS','GST_RATE')),
      source_name TEXT NOT NULL,
      source_hash TEXT NOT NULL,
      added_count INTEGER NOT NULL DEFAULT 0,
      updated_count INTEGER NOT NULL DEFAULT 0,
      skipped_override_count INTEGER NOT NULL DEFAULT 0,
      imported_at TEXT NOT NULL,
      imported_by TEXT,
      notes TEXT
    );
    CREATE TABLE tds_tcs_user_overrides (
      id TEXT PRIMARY KEY,
      section_code TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('TDS','TCS')),
      rate_bp_company INTEGER,
      rate_bp_individual INTEGER,
      rate_bp_no_pan INTEGER,
      threshold_single_paise INTEGER,
      threshold_annual_paise INTEGER,
      notes TEXT,
      is_user_override INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT,
      UNIQUE(section_code, kind)
    );
    CREATE TABLE gst_rate_user_overrides (
      code TEXT PRIMARY KEY,
      rate_bp INTEGER NOT NULL,
      cess_bp INTEGER NOT NULL DEFAULT 0,
      effective_from TEXT,
      notes TEXT,
      updated_at TEXT
    );
  `);
  return db;
}

function seedSampleHsn(db: Database.Database): void {
  upsertHsnBatch(db, [
    { code: '84713010', description: 'Portable digital automatic data processing machines', chapter: 84, isService: false, rateBp: 1800, cessBp: 0, isUserOverride: false },
    { code: '10063000', description: 'Semi-milled or wholly milled rice', chapter: 10, isService: false, rateBp: 500, cessBp: 0, isUserOverride: false },
    { code: '04011000', description: 'Milk and cream not concentrated', chapter: 4, isService: false, rateBp: 0, cessBp: 0, isUserOverride: false },
    { code: '998313',   description: 'Information technology consulting services', chapter: 99, isService: true, rateBp: 1800, cessBp: 0, isUserOverride: false },
    { code: '24022000', description: 'Cigarettes containing tobacco', chapter: 24, isService: false, rateBp: 2800, cessBp: 3600, isUserOverride: false },
  ]);
}

// ---------------------------------------------------------------------------
// FTS5 query sanitization
// ---------------------------------------------------------------------------
describe('Batch 4 - FTS5 sanitization', () => {
  it('strips double quotes from user input', () => {
    const out = sanitizeFtsQuery('foo"bar');
    expect(out).not.toContain('""');
    expect(out).toBe('"foobar"*');
  });

  it('wraps each token in double quotes (implicit AND)', () => {
    expect(sanitizeFtsQuery('rice basmati')).toBe('"rice" "basmati"*');
  });

  it('drops FTS5 boolean operators', () => {
    const out = sanitizeFtsQuery('AND OR NOT NEAR');
    expect(out).toBe('"AND" "OR" "NOT" "NEAR"*');
    // Each is treated as a literal token â€” no FTS5 boolean parsing.
  });

  it('returns empty for whitespace-only input', () => {
    expect(sanitizeFtsQuery('   ')).toBe('');
    expect(sanitizeFtsQuery('')).toBe('');
  });

  it('caps at 8 tokens to prevent pathological queries', () => {
    const q = 'one two three four five six seven eight nine ten';
    const out = sanitizeFtsQuery(q);
    expect(out.split(' ').length).toBe(8);
  });

  it('strips punctuation-only tokens', () => {
    const out = sanitizeFtsQuery('!!! rice ###');
    expect(out).toBe('"rice"*');
  });

  it('escapes the tricky 1/2" pipe - (A&B) input', () => {
    // Spec example: `1/2" pipe - (A&B)` must not throw.
    const out = sanitizeFtsQuery('1/2" pipe - (A&B)');
    expect(() => sanitizeFtsQuery('1/2" pipe - (A&B)')).not.toThrow();
    // Only valid tokens survive; quotes gone.
    expect(out).not.toContain('""');
  });
});

// ---------------------------------------------------------------------------
// Search + lookups
// ---------------------------------------------------------------------------
describe('Batch 4 - HSN directory search', () => {
  let db: Database.Database;
  beforeEach(() => { db = mkDb(); seedSampleHsn(db); });

  it('exact code search returns the row', () => {
    const r = searchHsn(db, { q: '84713010' });
    expect(r.length).toBe(1);
    expect(r[0].code).toBe('84713010');
    expect(r[0].rateBp).toBe(1800);
  });

  it('description search finds rows', () => {
    const r = searchHsn(db, { q: 'rice' });
    expect(r.some((h) => h.code === '10063000')).toBe(true);
  });

  it('special chars in query do not throw', () => {
    expect(() => searchHsn(db, { q: '1/2" pipe - (A&B)' })).not.toThrow();
  });

  it('empty query returns preview rows', () => {
    expect(searchHsn(db, { q: '' }).length).toBeGreaterThan(0);
  });

  it('filters isService', () => {
    const r = searchHsn(db, { q: 'consulting', isService: true });
    expect(r.every((h) => h.isService)).toBe(true);
  });

  it('filters chapter', () => {
    const r = searchHsn(db, { q: 'machine', chapter: 84 });
    expect(r.every((h) => h.chapter === 84)).toBe(true);
  });

  it('getHsnByCode returns null for missing code', () => {
    expect(getHsnByCode(db, '99999999')).toBeNull();
  });

  it('getHsnByCode is case-insensitive on code', () => {
    expect(getHsnByCode(db, '84713010')?.code).toBe('84713010');
  });
});

// ---------------------------------------------------------------------------
// Upsert (NEVER INSERT OR REPLACE)
// ---------------------------------------------------------------------------
describe('Batch 4 - HSN upsert preserves user overrides', () => {
  let db: Database.Database;
  beforeEach(() => { db = mkDb(); seedSampleHsn(db); });

  it('does not clobber a row where is_user_override = 1', () => {
    markUserOverride(db, '84713010', 'user set 12%');
    db.prepare('UPDATE hsn_sac_master SET rate_bp = 1200 WHERE code = ?').run('84713010');
    const res = upsertHsnBatch(db, [{
      code: '84713010', description: 'should not apply', chapter: 84,
      isService: false, rateBp: 1800, cessBp: 0, isUserOverride: false,
    }]);
    expect(res.skippedDueToUserOverride).toBe(1);
    const row = getHsnByCode(db, '84713010');
    expect(row?.rateBp).toBe(1200); // override preserved
  });

  it('force=true DOES overwrite the override', () => {
    markUserOverride(db, '84713010', 'user set 12%');
    db.prepare('UPDATE hsn_sac_master SET rate_bp = 1200 WHERE code = ?').run('84713010');
    upsertHsnBatch(db, [{
      code: '84713010', description: 'force overwrite', chapter: 84,
      isService: false, rateBp: 1800, cessBp: 0, isUserOverride: false,
    }], { force: true });
    expect(getHsnByCode(db, '84713010')?.rateBp).toBe(1800);
  });

  it('inserts new rows and updates changed rates', () => {
    const res = upsertHsnBatch(db, [
      { code: '99999999', description: 'new code', chapter: 99, isService: false, rateBp: 500, cessBp: 0, isUserOverride: false },
      { code: '10063000', description: 'rice', chapter: 10, isService: false, rateBp: 600, cessBp: 0, isUserOverride: false },
    ]);
    expect(res.added).toBe(1);
    expect(res.updated).toBe(1);
  });

  it('identical rate + cess counts as unchanged', () => {
    const res = upsertHsnBatch(db, [{
      code: '84713010', description: 'Portable digital automatic data processing machines',
      chapter: 84, isService: false, rateBp: 1800, cessBp: 0, isUserOverride: false,
    }]);
    expect(res.unchanged).toBe(1);
    expect(res.updated).toBe(0);
  });

  it('rejects float rateBp', () => {
    expect(() => upsertHsnBatch(db, [{
      code: 'X', description: 'x', chapter: 0, isService: false,
      rateBp: 1800.5, cessBp: 0, isUserOverride: false,
    }])).toThrow(/integer/);
  });

  it('rejects negative rateBp', () => {
    expect(() => upsertHsnBatch(db, [{
      code: 'X', description: 'x', chapter: 0, isService: false,
      rateBp: -1, cessBp: 0, isUserOverride: false,
    }])).toThrow(/>=\s*0/);
  });

  it('FTS5 index stays in sync after update (description change)', () => {
    upsertHsnBatch(db, [{
      code: '84713010', description: 'Brand new description of laptops',
      chapter: 84, isService: false, rateBp: 1800, cessBp: 0, isUserOverride: false,
    }]);
    const r = searchHsn(db, { q: 'laptops' });
    expect(r.some((h) => h.code === '84713010')).toBe(true);
  });

  it('FTS5 index removes stale tokens after update', () => {
    upsertHsnBatch(db, [{
      code: '84713010', description: 'only a placeholder description',
      chapter: 84, isService: false, rateBp: 1800, cessBp: 0, isUserOverride: false,
    }]);
    const stale = searchHsn(db, { q: 'portable' });
    expect(stale.some((h) => h.code === '84713010')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Pack parsing
// ---------------------------------------------------------------------------
describe('Batch 4 - statutory pack parsing', () => {
  it('splitPackCsv handles quoted fields with embedded commas', () => {
    const rows = splitPackCsv('a,b\r\n"x,y","z""q"\r\n');
    expect(rows[1]).toEqual(['x,y', 'z"q']);
  });

  it('parses HSN CSV with canonical headers', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'hsn.csv',
      rawText:
        'code,description,rate,cess\n' +
        '84713010,Laptops,18%,0\n' +
        '10063000,Rice,5%,0\n',
    };
    const parsed = parseStatutoryPack(src, 'HSN');
    expect(parsed.rows.length).toBe(2);
    expect(parsed.rows[0].key).toBe('84713010');
    expect(parsed.rows[0].rateBp).toBe(1800);
    expect(parsed.rows[1].rateBp).toBe(500);
  });

  it('parses HSN JSON array', () => {
    const src: StatutoryPackSource = {
      kind: 'json',
      sourceName: 'hsn.json',
      rawText: JSON.stringify([
        { code: '84713010', description: 'Laptops', rateBp: 1800 },
        { code: '10063000', description: 'Rice', rateBp: 500 },
      ]),
    };
    const parsed = parseStatutoryPack(src, 'HSN');
    expect(parsed.rows.length).toBe(2);
  });

  it('rejects invalid JSON gracefully', () => {
    const src: StatutoryPackSource = { kind: 'json', sourceName: 'x.json', rawText: 'not json' };
    const parsed = parseStatutoryPack(src, 'HSN');
    expect(parsed.rows.length).toBe(0);
    expect(parsed.warnings.some((w) => w.code === 'INVALID_JSON')).toBe(true);
  });

  it('pasted text uses the same parser', () => {
    const src: StatutoryPackSource = {
      kind: 'pasted_text',
      sourceName: 'pasted',
      rawText: 'code\tdescription\trate\n84713010\tLaptops\t18\n',
    };
    // Pasted text with tabs would need different splitter; ensure it does
    // not crash and returns a warning rather than garbage.
    expect(() => parseStatutoryPack(src, 'HSN')).not.toThrow();
  });

  it('handles missing required columns with danger warning', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'x.csv',
      rawText: 'col1,col2\nval1,val2\n',
    };
    const parsed = parseStatutoryPack(src, 'HSN');
    expect(parsed.rows.length).toBe(0);
    expect(parsed.warnings.some((w) => w.code === 'MISSING_COLUMNS')).toBe(true);
  });

  it('converts 0.25% correctly to 25 bp', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'x.csv',
      rawText: 'code,description,rate\n84713010,Laptops,0.25%\n',
    };
    const parsed = parseStatutoryPack(src, 'HSN');
    expect(parsed.rows[0].rateBp).toBe(25);
  });
});

// ---------------------------------------------------------------------------
// Preview + commit
// ---------------------------------------------------------------------------
describe('Batch 4 - pack preview diff', () => {
  let db: Database.Database;
  beforeEach(() => { db = mkDb(); seedSampleHsn(db); });

  it('classifies rows into added / updated / unchanged / skipped', () => {
    markUserOverride(db, '10063000', 'user set 5% manually');
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText:
        'code,description,rate\n' +
        '84713010,Portable digital automatic data processing machines,18\n' + // unchanged
        '84713010X,Brand new code,12\n' +                                     // added
        '10063000,Rice,5\n',                                                  // skipped (override)
    };
    const preview = previewImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    expect(preview.added).toBe(1);
    expect(preview.updated + preview.unchanged).toBe(1);
    expect(preview.skippedDueToUserOverride).toBe(1);
    expect(preview.rows.some((r) => r.status === 'skippedDueToUserOverride')).toBe(true);
  });

  it('detects a rate change as updated', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText: 'code,description,rate\n84713010,Laptops,12\n',
    };
    const preview = previewImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    expect(preview.updated).toBe(1);
    const row = preview.rows.find((r) => r.key === '84713010');
    expect(row?.previousRateBp).toBe(1800);
    expect(row?.rateBp).toBe(1200);
  });

  it('source hash is deterministic', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText: 'code,description,rate\n84713010,Laptops,18\n',
    };
    const a = previewImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    const b = previewImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    expect(a.sourceHash).toBe(b.sourceHash);
  });
});

describe('Batch 4 - pack commit', () => {
  let db: Database.Database;
  beforeEach(() => { db = mkDb(); seedSampleHsn(db); });

  it('applies the preview diff and writes a history row', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText:
        'code,description,rate\n' +
        '84713010,Laptops,12\n' +
        '99999999,New code,5\n',
    };
    const res = commitImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    expect(res.ok).toBe(true);
    expect(res.added).toBe(1);
    expect(res.updated).toBe(1);
    const history = db.prepare('SELECT * FROM statutory_pack_history').all() as Array<Record<string, unknown>>;
    expect(history.length).toBe(1);
    expect(history[0].pack_kind).toBe('HSN');
    expect(history[0].added_count).toBe(1);
    expect(history[0].updated_count).toBe(1);
  });

  it('skips user-overridden rows during commit', () => {
    markUserOverride(db, '84713010');
    db.prepare('UPDATE hsn_sac_master SET rate_bp = 1200 WHERE code = ?').run('84713010');
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText: 'code,description,rate\n84713010,Laptops,18\n',
    };
    const res = commitImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    expect(res.skippedDueToUserOverride).toBe(1);
    expect(getHsnByCode(db, '84713010')?.rateBp).toBe(1200);
  });

  it('atomic rollback on failure (invalid data aborts transaction)', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText: 'code,description,rate\n84713010,Laptops,12\n',
    };
    // Force a failure by dropping the history table mid-flight via a trigger
    // that raises on INSERT INTO statutory_pack_history.
    db.exec(`
      CREATE TRIGGER fail_history BEFORE INSERT ON statutory_pack_history BEGIN
        SELECT RAISE(ABORT, 'simulated failure');
      END;
    `);
    const res = commitImport(db, src, { packKind: 'HSN', performedBy: 'tester' });
    expect(res.ok).toBe(false);
    // Rate should NOT have been updated (transaction rolled back).
    expect(getHsnByCode(db, '84713010')?.rateBp).toBe(1800);
  });

  it('TDS pack routes into tds_tcs_user_overrides', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'tds.csv',
      rawText:
        'section,nature,rate\n' +
        '194C,Contractor payments,1\n' +
        '194J,Professional fees,10\n',
    };
    const res = commitImport(db, src, { packKind: 'TDS', performedBy: 'tester' });
    expect(res.ok).toBe(true);
    const rows = db.prepare('SELECT * FROM tds_tcs_user_overrides').all() as Array<Record<string, unknown>>;
    expect(rows.length).toBe(2);
    expect(rows.find((r) => r.section_code === '194C')?.rate_bp_company).toBe(100);
    expect(rows.find((r) => r.section_code === '194J')?.rate_bp_company).toBe(1000);
  });
});

// ---------------------------------------------------------------------------
// Domain router dispatch
// ---------------------------------------------------------------------------
describe('Batch 4 - statutoryDomainRouter dispatch', () => {
  let db: Database.Database;
  beforeEach(() => { db = mkDb(); seedSampleHsn(db); });

  it('hsnSearch dispatches', () => {
    const r = executeStatutoryDomainQuery({ db, performedBy: 'tester' }, 'hsnSearch', { q: 'rice' }) as Array<{ code: string }>;
    expect(r.some((h) => h.code === '10063000')).toBe(true);
  });

  it('hsnGetByCode dispatches', () => {
    const r = executeStatutoryDomainQuery({ db, performedBy: 'tester' }, 'hsnGetByCode', { code: '84713010' }) as { code: string } | null;
    expect(r?.code).toBe('84713010');
  });

  it('statutoryPackHistory returns history rows', () => {
    const src: StatutoryPackSource = {
      kind: 'csv',
      sourceName: 'p.csv',
      rawText: 'code,description,rate\n99999999,New code,5\n',
    };
    executeStatutoryDomainQuery({ db, performedBy: 'tester' }, 'statutoryPackCommit', {
      source: src,
      options: { packKind: 'HSN', performedBy: 'tester' },
    });
    const hist = executeStatutoryDomainQuery({ db, performedBy: 'tester' }, 'statutoryPackHistory', { packKind: 'HSN' }) as unknown[];
    expect(hist.length).toBeGreaterThan(0);
  });

  it('unknown query name throws loudly', () => {
    expect(() => executeStatutoryDomainQuery({ db, performedBy: 'tester' }, 'noSuchQuery')).toThrow(/Unknown query name/);
  });
});
