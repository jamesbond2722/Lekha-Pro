import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import {
  compareVouchersChronological,
  computeDayBookTypedSummary,
} from '../src/shared/voucherOrderingAndTotals';
import { buildVoucherFromAuditSnapshot } from '../src/components/audit/EditLogDiffModal';
import { savePrintDefaults } from '../electron/engine/printDefaultsEngine';

describe('Phase 3A: Registers, Read-Only Voucher View & Audit Trail', () => {
  it('orders same-date vouchers deterministically by date -> voucherNumber -> id', () => {
    const list = [
      { id: 'v3', date: '2026-04-10', voucherNumber: 'INV-10' },
      { id: 'v1', date: '2026-04-10', voucherNumber: 'INV-2' },
      { id: 'v2', date: '2026-04-09', voucherNumber: 'INV-99' },
    ];
    const sorted = [...list].sort((a, b) => compareVouchersChronological(a, b, 'asc'));
    expect(sorted.map((x) => x.id)).toEqual(['v2', 'v1', 'v3']);
  });

  it('computes typed Day Book summary totals instead of summing incompatible voucher types (RC-9)', () => {
    const vouchers = [
      { id: '1', date: '2026-04-10', voucherNumber: 'S-1', voucherType: 'Sales', totalAmountPaise: 118000 },
      { id: '2', date: '2026-04-10', voucherNumber: 'P-1', voucherType: 'Purchase', totalAmountPaise: 59000 },
      { id: '3', date: '2026-04-10', voucherNumber: 'R-1', voucherType: 'Receipt', totalAmountPaise: 118000 },
      { id: '4', date: '2026-04-10', voucherNumber: 'S-2', voucherType: 'Sales', totalAmountPaise: 50000, isCancelled: true },
    ];
    const summary = computeDayBookTypedSummary(vouchers);
    expect(summary.activeCount).toBe(3);
    expect(summary.cancelledCount).toBe(1);
    expect(summary.salesOutwardPaise).toBe(118000);
    expect(summary.purchaseInwardPaise).toBe(59000);
    expect(summary.receiptsPaise).toBe(118000);
  });

  it('converts audit snapshots into Dr/Cr voucher structures with resolved ledger names (V4)', () => {
    const snap = {
      voucher_type: 'Receipt',
      voucher_number: 'RCT-004',
      date: '2026-04-15',
      party_ledger_id: 'led_cust_1',
      narration: 'NEFT receipt',
      entries: [
        { ledger_id: 'led_bank_1', type: 'Dr', amount_paise: 500000 },
        { ledger_id: 'led_cust_1', type: 'Cr', amount_paise: 500000 },
      ],
    };
    const v = buildVoucherFromAuditSnapshot(snap, 'Receipt', 'RCT-004', '2026-04-15', {
      led_bank_1: 'State Bank Current A/c',
      led_cust_1: 'Sample Customer A',
    });
    expect(v).not.toBeNull();
    expect(v?.partyName).toBe('Sample Customer A');
    expect(v?.entries[0].ledgerName).toBe('State Bank Current A/c');
    expect(v?.entries[1].ledgerName).toBe('Sample Customer A');
  });

  it('deduplicates identical settings updates in audit_log (RC-14)', () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE settings (id TEXT PRIMARY KEY, print_defaults_json TEXT, updated_at TEXT);
      INSERT INTO settings (id, print_defaults_json) VALUES ('current', '{}');
      CREATE TABLE audit_log (
        id TEXT PRIMARY KEY, entity_type TEXT, entity_id TEXT,
        action TEXT, details_json TEXT, performed_by TEXT
      );
    `);

    const first = savePrintDefaults(db, 'taxInvoice', { showBank: true }, 'Owner');
    expect(first.auditWritten).toBe(true);

    const second = savePrintDefaults(db, 'taxInvoice', { showBank: true }, 'Owner');
    expect(second.auditWritten).toBe(false);

    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM audit_log').get() as { cnt: number };
    expect(countRow.cnt).toBe(1);
    db.close();
  });
});
