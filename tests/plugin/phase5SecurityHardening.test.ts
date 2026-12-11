import { describe, expect, it } from 'vitest';
import { guardSql } from '../../electron/engine/plugin/pluginSqlGuard';
import { validatePlugin } from '../../electron/engine/plugin/pluginValidator';
import { sanitizeCsvCell } from '../../src/shared/csvSanitizer';

describe('Batch 5B: SQL guard hardening', () => {
  it('allows single SELECT or read-only CTE over allow-listed accounting tables', () => {
    expect(guardSql('SELECT id, voucher_number, total_paise FROM vouchers WHERE is_cancelled = 0').ok).toBe(true);
    expect(
      guardSql(
        'WITH sales_cte AS (SELECT party_ledger_id, SUM(total_paise) AS amt FROM vouchers GROUP BY party_ledger_id) SELECT l.name, s.amt FROM sales_cte s JOIN ledgers l ON l.id = s.party_ledger_id'
      ).ok
    ).toBe(true);
  });

  it('rejects multiple statements, comments, pragma_*, readfile/writefile, and non-allow-listed tables', () => {
    expect(guardSql('SELECT 1 FROM vouchers; DROP TABLE vouchers').ok).toBe(false);
    expect(guardSql('SELECT /* hidden */ id FROM vouchers').ok).toBe(false);
    expect(guardSql('SELECT * FROM company_users').ok).toBe(false);
    expect(guardSql('SELECT * FROM sqlite_master').ok).toBe(false);
    expect(guardSql("SELECT * FROM pragma_table_info('vouchers')").ok).toBe(false);
    expect(guardSql("SELECT readfile('/etc/passwd') FROM vouchers").ok).toBe(false);
    expect(guardSql('WITH x AS (DELETE FROM vouchers RETURNING id) SELECT * FROM x').ok).toBe(false);
  });
});

describe('Batch 5B: Plugin JSON validator prototype-pollution & depth guard', () => {
  it('rejects __proto__, constructor, prototype, and code execution keys at any depth', () => {
    const protoAttack = '{"schemaVersion":"1.0","name":"Evil","version":"1.0","capability":"export_template","__proto__":{"polluted":true},"payload":{"capability":"export_template","columns":[{"key":"a","label":"A"}]}}';
    const res1 = validatePlugin(protoAttack);
    expect(res1.ok).toBe(false);
    expect(res1.issues.some((i) => i.code === 'FORBIDDEN_KEY')).toBe(true);

    const nestedCtor = JSON.stringify({
      schemaVersion: '1.0',
      name: 'Evil2',
      version: '1.0',
      capability: 'export_template',
      payload: {
        capability: 'export_template',
        columns: [{ key: 'a', label: 'A', constructor: {} }],
      },
    });
    const res2 = validatePlugin(nestedCtor);
    expect(res2.ok).toBe(false);
    expect(res2.issues.some((i) => i.code === 'FORBIDDEN_KEY')).toBe(true);
  });
});

describe('Batch 5B: CSV formula injection sanitizer', () => {
  it('prefixes formula starters, leading whitespace/quote tricks, and full-width Unicode variants', () => {
    expect(sanitizeCsvCell('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(sanitizeCsvCell('  +1+2')).toBe("'  +1+2");
    expect(sanitizeCsvCell('"-100')).toBe('\'"-100');
    expect(sanitizeCsvCell('@cmd')).toBe("'@cmd");
    expect(sanitizeCsvCell('\tcmd')).toBe("'\tcmd");
    expect(sanitizeCsvCell('＝1+1')).toBe("'＝1+1");
    expect(sanitizeCsvCell('＋1+1')).toBe("'＋1+1");
    expect(sanitizeCsvCell('Normal Ledger Name')).toBe('Normal Ledger Name');
  });
});
