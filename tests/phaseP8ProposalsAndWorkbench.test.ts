/**
 * LekhaPro: Phase P8 — Proposed Entries Engine & Safety Gate Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  countPendingProposals,
  createProposals,
  listProposals,
  postProposals,
  rejectProposal,
  undoProposal
} from '../electron/engine/proposals/proposalEngine';

describe('Phase P8: Proposed Entries Inbox (Whitelist, Deduplication, Post, Undo)', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p8_'));
    dbPath = path.join(tempDir, 'TestP8.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    // Seed two ledgers and one stock item with negative opening stock
    db.prepare(
      "INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('led_dep', 'Depreciation Expense', 'grp_indirect_expenses', 0, 'Dr')"
    ).run();
    db.prepare(
      "INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('led_asset', 'Plant & Machinery', 'grp_fixed_assets', 500000, 'Dr')"
    ).run();
    db.prepare(
      "INSERT OR IGNORE INTO stock_items (id, name, unit_id, opening_qty_milli, opening_value_paise) VALUES ('itm_neg', 'CPVC Pipe', 'unit_nos', -12000, 0)"
    ).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects disallowed proposal types and unbalanced journals', () => {
    expect(() =>
      createProposals(db, [
        {
          sourceType: 'plugin',
          sourceId: 'bad_plugin',
          rowKey: 'r1',
          proposalType: 'deleteVoucher' as any,
          reason: 'Should fail',
          payload: {} as any
        }
      ])
    ).toThrow(/Disallowed proposal type/);

    expect(() =>
      createProposals(db, [
        {
          sourceType: 'depreciation',
          sourceId: 'fy_26',
          rowKey: 'unbal',
          proposalType: 'voucherDraft',
          reason: 'Unbalanced',
          payload: {
            voucherType: 'Journal',
            date: '2026-03-31',
            narration: 'Bad',
            entries: [
              { ledgerId: 'led_dep', type: 'Dr', amountPaise: 10000 },
              { ledgerId: 'led_asset', type: 'Cr', amountPaise: 9000 }
            ]
          }
        }
      ])
    ).toThrow(/unbalanced/i);
  });

  it('deduplicates re-runs, posts balanced depreciation journal, and supports Undo', () => {
    const input = {
      sourceType: 'depreciation' as const,
      sourceId: 'fy_2025_26',
      rowKey: 'dep_row_1',
      period: '2025-26',
      proposalType: 'voucherDraft' as const,
      reason: 'Year-End Depreciation',
      payload: {
        voucherType: 'Journal' as const,
        date: '2026-03-31',
        narration: 'Annual depreciation',
        entries: [
          { ledgerId: 'led_dep', type: 'Dr' as const, amountPaise: 75000 },
          { ledgerId: 'led_asset', type: 'Cr' as const, amountPaise: 75000 }
        ]
      }
    };

    const r1 = createProposals(db, [input]);
    expect(r1.createdCount).toBe(1);
    const r2 = createProposals(db, [input]);
    expect(r2.createdCount).toBe(0);
    expect(r2.skippedDuplicates).toBe(1);
    expect(countPendingProposals(db)).toBe(1);

    const posted = postProposals(db, r1.ids, { performedBy: 'owner' });
    expect(posted[0].ok).toBe(true);
    expect(posted[0].postedVoucherId).toBeTruthy();
    expect(countPendingProposals(db)).toBe(0);

    const undone = undoProposal(db, r1.ids[0], 'owner');
    expect(undone.ok).toBe(true);
    const rows = listProposals(db, { status: 'undone' });
    expect(rows.length).toBe(1);
  });

  it('posts stockOpeningSet for negative stock and restores old opening on Undo', () => {
    const created = createProposals(db, [
      {
        sourceType: 'workbench',
        sourceId: 'wb_neg_stock',
        rowKey: 'itm_neg',
        proposalType: 'stockOpeningSet',
        reason: 'Fix negative opening stock',
        payload: { itemId: 'itm_neg', newOpeningQtyMilli: 0, newOpeningValuePaise: 0 }
      }
    ]);
    const postRes = postProposals(db, created.ids);
    expect(postRes[0].ok).toBe(true);

    const afterPost = db.prepare('SELECT opening_qty_milli FROM stock_items WHERE id = ?').get('itm_neg') as any;
    expect(afterPost.opening_qty_milli).toBe(0);

    const undoRes = undoProposal(db, created.ids[0]);
    expect(undoRes.ok).toBe(true);
    const afterUndo = db.prepare('SELECT opening_qty_milli FROM stock_items WHERE id = ?').get('itm_neg') as any;
    expect(afterUndo.opening_qty_milli).toBe(-12000);
  });

  it('allows rejecting a draft proposal', () => {
    const created = createProposals(db, [
      {
        sourceType: 'workbench',
        sourceId: 'wb_1',
        rowKey: 'r_rej',
        proposalType: 'stockOpeningSet',
        reason: 'Reject me',
        payload: { itemId: 'itm_neg', newOpeningQtyMilli: 5000, newOpeningValuePaise: 1000 }
      }
    ]);
    expect(rejectProposal(db, created.ids[0], 'owner')).toBe(true);
    expect(countPendingProposals(db)).toBe(0);
  });
});
