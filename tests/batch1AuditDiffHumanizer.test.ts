import { describe, expect, it } from 'vitest';
import {
  humanizeAuditDiff,
  formatShortHash,
} from '../src/components/audit/auditDiffHumanizer';

describe('Batch 1 - Audit Diff Humanizer', () => {
  const lookups = {
    ledgersById: {
      led_cash: { name: 'Cash' },
      led_hdfc: { name: 'HDFC Bank' },
    },
    stockItemsById: { stk_widget: { name: 'Widget A' } },
    groupsById: { grp_sales: { name: 'Sales Accounts' } },
    godownsById: { god_main: { name: 'Main Godown' } },
    unitsById: { unit_nos: { name: 'Nos' } },
  };

  it('builds human header from voucher metadata', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '239', voucherDate: '2026-03-31',
      before: {}, after: {}, action: 'Updated',
    }, lookups);
    expect(h.header).toContain('Payment Voucher');
    expect(h.header).toContain('#239');
    expect(h.header).toContain('31-Mar-2026');
  });

  it('never shows raw UUIDs when a name exists', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '239', voucherDate: '2026-03-31',
      before: { ledger_id: 'led_cash' }, after: { ledger_id: 'led_hdfc' },
    }, lookups);
    const row = h.rows.find((r) => r.label === 'Ledger');
    expect(row?.beforeDisplay).toBe('Cash');
    expect(row?.afterDisplay).toBe('HDFC Bank');
    expect(row?.beforeDisplay).not.toContain('led_');
  });

  it('falls back to raw id when lookup missing (never throws)', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { ledger_id: 'led_unknown' }, after: { ledger_id: 'led_unknown' },
    }, lookups);
    expect(h.rows.find((r) => r.label === 'Ledger')?.beforeDisplay).toBe('led_unknown');
  });

  it('formats *_paise columns as money', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Sales', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { total_paise: 100000 }, after: { total_paise: 123456 },
    }, lookups);
    const row = h.rows.find((r) => r.label === 'Total');
    expect(row?.beforeDisplay).toBe('\u20B91,000.00');
    expect(row?.afterDisplay).toBe('\u20B91,234.56');
  });

  it('formats *_milli columns as quantities with 3 decimals', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Sales', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { qty_milli: 2500 }, after: { qty_milli: 3000 },
    }, lookups);
    const row = h.rows.find((r) => r.label === 'Quantity');
    expect(row?.beforeDisplay).toBe('2.500');
    expect(row?.afterDisplay).toBe('3.000');
  });

  it('renders empty as "Not set"', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { narration: '' }, after: { narration: 'Being rent paid' },
    }, lookups);
    const row = h.rows.find((r) => r.label === 'Narration');
    expect(row?.beforeDisplay).toBe('Not set');
    expect(row?.afterDisplay).toBe('Being rent paid');
  });

  it('hides technical columns by flag', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { id: 'vch_1', created_at: '2026-01-01', narration: 'a' },
      after: { id: 'vch_1', created_at: '2026-01-01', narration: 'b' },
    }, lookups);
    expect(h.rows.find((r) => r.label === 'Id')?.isTechnical).toBe(true);
    expect(h.rows.find((r) => r.label === 'Created At')?.isTechnical).toBe(true);
  });

  it('places user-visible changed rows first in sort order', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { id: 'a', narration: 'old', created_at: 'x' },
      after: { id: 'b', narration: 'new', created_at: 'y' },
    }, lookups);
    expect(h.rows[0].label).toBe('Narration');
    expect(h.rows[0].isTechnical).toBe(false);
    expect(h.rows[0].isUnchanged).toBe(false);
  });

  it('summary lists only user-visible changes', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1', voucherDate: '2026-01-01',
      before: { id: 'a', narration: 'old' }, after: { id: 'b', narration: 'new' },
    }, lookups);
    expect(h.visibleChangedCount).toBe(1);
    expect(h.summary).toContain('Narration');
    expect(h.summary).not.toContain('Id');
  });

  it('collapses SHA-256 row hash into a short badge identifier', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1', voucherDate: '2026-01-01',
      before: {}, after: {},
      rowHash: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    }, lookups);
    expect(h.shortHash).toBe('abcdef012345');
    expect(formatShortHash(h.shortHash)).toBe('sha256:abcdef012345\u2026');
  });

  it('handles null / undefined before & after without throwing', () => {
    expect(() => humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: null, voucherDate: null,
      before: null, after: null,
    }, lookups)).not.toThrow();
  });

  it('formats ISO datetime into human date', () => {
    const h = humanizeAuditDiff({
      voucherType: 'Payment', voucherNumber: '1',
      voucherDate: '2026-03-31T23:59:59Z', before: {}, after: {},
    }, lookups);
    expect(h.header).toContain('31-Mar-2026');
  });
});
