import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { runMigrations } from '../electron/db/migrationRunner';
import { VOUCHER_TYPE_MATRIX, getVoucherTypeConfig } from '../electron/engine/vouchers/voucherMatrix';
import { checkVoucherFeatureGate } from '../electron/engine/vouchers/voucherFeatureGate';
import { postVoucher } from '../electron/engine/postVoucher';
import { cancelVoucher } from '../electron/engine/cancelVoucher';
import { setFeatureFlag, isFeatureEnabled, loadFeatureDefinitions } from '../electron/engine/featureFlags';
import { getEditLogsByEntityQuery } from '../electron/db/queries/editLogQueries';
import { VOUCHER_TYPE_GROUPS } from '../src/components/vouchers/VoucherTypeSwitcherModal';
import { VOUCHER_TYPES } from '../src/components/vouchers/VoucherTypeBar';
import { VOUCHER_TYPE_FEATURE_KEY } from '../src/shared/voucherTypeFeatures';
import { getVoucherPrintMeta } from '../src/components/print/printDocumentConfig';
import type { VoucherType } from '../src/types';

const ALL: Record<VoucherType, true> = {
  Contra: true, Payment: true, Receipt: true, Journal: true, Sales: true, Purchase: true,
  'Debit Note': true, 'Credit Note': true, Memorandum: true, 'Reversing Journal': true, Optional: true,
  'Sales Return': true, 'Purchase Return': true, 'Stock Journal': true, 'Physical Stock': true,
  'Delivery Note': true, 'Receipt Note': true, 'Rejections In': true, 'Rejections Out': true,
  'Sales Order': true, 'Purchase Order': true, 'Proforma Invoice': true, Quotation: true,
  'Delivery Challan': true, 'Material In': true, 'Material Out': true
};
const TYPES = Object.keys(ALL) as VoucherType[];
const templatesDir = path.resolve(__dirname, '../electron/templates');

describe('Phase 1: voucher type truth table (26 types)', () => {
  it('covers every one of the 26 types', () => {
    expect(TYPES.length).toBe(26);
  });

  it.each(TYPES)('%s: rule exists, reachable from the screen, feature switch matches', (t) => {
    expect(VOUCHER_TYPE_MATRIX[t], `${t} missing in voucherMatrix`).toBeDefined();
    const inBar = VOUCHER_TYPES.includes(t);
    const inF10 = VOUCHER_TYPE_GROUPS.some((g) => g.types.includes(t));
    expect(inBar || inF10, `${t} cannot be reached from the type bar or F10`).toBe(true);
    expect(VOUCHER_TYPE_FEATURE_KEY[t]).toBe(VOUCHER_TYPE_MATRIX[t].feature_key);
    const key = VOUCHER_TYPE_MATRIX[t].feature_key;
    if (key) expect(loadFeatureDefinitions(templatesDir).some((d) => d.key === key), `feature ${key} undefined`).toBe(true);
  });

  it('F10 lists every type that is not already a main bar button', () => {
    const listed = new Set(VOUCHER_TYPE_GROUPS.flatMap((g) => g.types));
    for (const t of TYPES) expect(listed.has(t), `${t} missing from F10`).toBe(true);
  });

  it('turning on a gated feature enables it (with its dependencies)', () => {
    const db = new Database(':memory:');
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
    for (const key of new Set(Object.values(VOUCHER_TYPE_FEATURE_KEY))) {
      expect(isFeatureEnabled(db, key!)).toBe(false);
      setFeatureFlag(db, key!, true, 'user', templatesDir);
      expect(isFeatureEnabled(db, key!)).toBe(true);
    }
    db.close();
  });

  it('every type has a print layout', () => {
    for (const t of TYPES) {
      const meta = getVoucherPrintMeta({ voucherType: t, cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0 } as any);
      expect(meta, t).toBeTruthy();
    }
  });

  describe('save and cancel in the engine, with audit trail', () => {
    let db: any;
    beforeEach(() => {
      db = new Database(':memory:');
      db.pragma('foreign_keys = ON');
      runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
      db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default) VALUES ('grp_a','Assets','Asset',0,1),('grp_i','Income','Income',1,1)`).run();
      db.prepare(`INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('led_dr','Debit Ledger','grp_a',0,'Dr'),('led_cr','Credit Ledger','grp_i',0,'Cr')`).run();
      db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol) VALUES ('u_pc','Pieces','Pcs')`).run();
      db.prepare(`INSERT OR IGNORE INTO stock_items (id, name, unit_id, hsn_code) VALUES ('si_1','Test Item','u_pc','1234')`).run();
    });
    afterEach(() => db.close());

    it.each(TYPES)('%s saves, appears in vouchers, cancels and is logged', (t) => {
      const cfg = getVoucherTypeConfig(t);
      const input: any = {
        voucherTypeId: `vtype_${t.toLowerCase().replace(/\s+/g, '_')}`,
        voucherType: t,
        date: '2026-06-15',
        partyLedgerId: cfg.needs_party ? 'led_dr' : undefined,
        narration: `truth table ${t}`,
        entries: cfg.affects_accounts
          ? [{ ledgerId: 'led_dr', type: 'Dr', amountPaise: 10000 }, { ledgerId: 'led_cr', type: 'Cr', amountPaise: 10000 }]
          : [],
        stockMovements: cfg.affects_stock
          ? [{ itemId: 'si_1', movementType: 'IN', qtyMilli: 1000, ratePaise: 10000, amountPaise: 10000 }]
          : undefined,
        performedBy: 'tester'
      };
      const res = postVoucher(db, input);
      expect(res.success, res.error).toBe(true);
      const row = db.prepare('SELECT voucher_type, is_cancelled FROM vouchers WHERE id = ?').get(res.voucherId);
      expect(row.voucher_type).toBe(t);
      expect(row.is_cancelled).toBe(0);
      const cancel = cancelVoucher(db, res.voucherId!, 'truth table cancel', 'tester');
      expect(cancel.success, cancel.error).toBe(true);
      expect(db.prepare('SELECT is_cancelled FROM vouchers WHERE id = ?').get(res.voucherId).is_cancelled).toBe(1);
      const logs = getEditLogsByEntityQuery(db, 'voucher', res.voucherId!);
      expect(logs.length).toBeGreaterThan(0);
    });
  });
});

describe('Phase 1: screen save is refused when the feature switch is off', () => {
  const GATED = (Object.keys(VOUCHER_TYPE_FEATURE_KEY) as VoucherType[]);
  let db: any;
  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
  });
  afterEach(() => db.close());

  it.each(GATED)('%s: refused with a clear message while off, allowed once on', (t) => {
    const key = VOUCHER_TYPE_FEATURE_KEY[t]!;
    setFeatureFlag(db, key, false, 'user', templatesDir);
    const msg = checkVoucherFeatureGate(db, { voucherType: t }, templatesDir);
    expect(msg).toContain('Turn on');
    expect(msg).toContain('in Features');
    expect(msg).toContain(t);
    setFeatureFlag(db, key, true, 'user', templatesDir);
    expect(checkVoucherFeatureGate(db, { voucherType: t }, templatesDir)).toBeNull();
  });

  it('types with no feature switch are never refused', () => {
    for (const t of TYPES.filter((x) => !VOUCHER_TYPE_FEATURE_KEY[x])) {
      expect(checkVoucherFeatureGate(db, { voucherType: t }, templatesDir), t).toBeNull();
    }
  });

  it('an old voucher of a switched-off type can still be edited, and cancelled', () => {
    const t: VoucherType = 'Stock Journal';
    const key = VOUCHER_TYPE_FEATURE_KEY[t]!;
    db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol) VALUES ('u_pc','Pieces','Pcs')`).run();
    db.prepare(`INSERT OR IGNORE INTO stock_items (id, name, unit_id, hsn_code) VALUES ('si_1','Test Item','u_pc','1234')`).run();
    const res = postVoucher(db, {
      voucherTypeId: 'vtype_stock_journal', voucherType: t, date: '2026-06-15', entries: [],
      stockMovements: [{ itemId: 'si_1', movementType: 'IN', qtyMilli: 1000, ratePaise: 10000, amountPaise: 10000 }],
      performedBy: 'tester'
    } as any);
    expect(res.success, res.error).toBe(true);
    setFeatureFlag(db, key, false, 'user', templatesDir);
    expect(checkVoucherFeatureGate(db, { voucherType: t }, templatesDir)).not.toBeNull();
    expect(checkVoucherFeatureGate(db, { voucherType: t, id: res.voucherId }, templatesDir)).toBeNull();
    expect(cancelVoucher(db, res.voucherId!, 'old voucher', 'tester').success).toBe(true);
  });
});
