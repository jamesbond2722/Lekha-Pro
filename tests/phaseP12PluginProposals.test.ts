/**
 * LekhaPro: Phase P12 — Plugin Proposal Validator & Proposed Entries Integration Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  buildProposalsFromPluginRows,
  validatePluginProposalSpec
} from '../electron/engine/plugin/pluginProposalValidator';
import { createProposals, postProposals } from '../electron/engine/proposals/proposalEngine';
import { STARTER_PROPOSER_PLUGINS } from '../src/shared/proposerPluginLibrary';

describe('Phase P12: Proposer Plugins -> Proposed Entries Inbox', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p12_'));
    dbPath = path.join(tempDir, 'TestP12.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
    db.prepare(
      "INSERT OR IGNORE INTO stock_items (id, name, unit_id, opening_qty_milli, opening_value_paise) VALUES ('itm_neg_1', 'PVC Valve', 'unit_nos', -5000, 0)"
    ).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects delete proposals, unknown columns, and > 200 rows', () => {
    const delIssues = validatePluginProposalSpec({ type: 'deleteVoucher', rowKeyColumn: 'id' });
    expect(delIssues.some((i) => i.code === 'DISALLOWED_PROPOSAL_TYPE')).toBe(true);

    const colIssues = validatePluginProposalSpec(
      {
        type: 'stockOpeningSet',
        rowKeyColumn: 'item_id',
        itemColumn: 'missing_col',
        openingQtyMilliColumn: 'new_qty',
        openingValuePaiseColumn: 'new_val'
      },
      new Set(['item_id', 'new_qty', 'new_val'])
    );
    expect(colIssues.some((i) => i.code === 'UNKNOWN_COLUMN')).toBe(true);

    const starter = STARTER_PROPOSER_PLUGINS[0];
    const tooMany = Array.from({ length: 201 }, (_, i) => ({
      item_id: `i_${i}`,
      item_name: `Item ${i}`,
      new_qty_milli: 0,
      new_value_paise: 0
    }));
    const built = buildProposalsFromPluginRows({
      pluginId: starter.id,
      pluginName: starter.name,
      period: '2026-04',
      defaultDate: '2026-04-01',
      spec: starter.proposal!,
      rows: tooMany
    });
    expect(built.proposals.length).toBe(0);
    expect(built.errors[0]).toMatch(/200/);
  });

  it('turns negative-stock plugin rows into deduplicated Proposed Entries and posts on Confirm', () => {
    const starter = STARTER_PROPOSER_PLUGINS[0];
    const built = buildProposalsFromPluginRows({
      pluginId: starter.id,
      pluginName: starter.name,
      period: '2026-04',
      defaultDate: '2026-04-01',
      spec: starter.proposal!,
      rows: [{ item_id: 'itm_neg_1', item_name: 'PVC Valve', new_qty_milli: 0, new_value_paise: 0 }]
    });
    expect(built.errors).toEqual([]);
    expect(built.proposals.length).toBe(1);

    const first = createProposals(db, built.proposals);
    expect(first.createdCount).toBe(1);
    const second = createProposals(db, built.proposals);
    expect(second.createdCount).toBe(0);
    expect(second.skippedDuplicates).toBe(1);

    const posted = postProposals(db, first.ids, { performedBy: 'owner' });
    expect(posted[0].ok).toBe(true);
    const row = db.prepare('SELECT opening_qty_milli FROM stock_items WHERE id = ?').get('itm_neg_1') as any;
    expect(row.opening_qty_milli).toBe(0);
  });
});
