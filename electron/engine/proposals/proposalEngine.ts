/**
 * LekhaPro: Phase P8 — Proposed Entries Engine
 * Rule R2: Draft first, human confirms, engine posts, audit_log + undo.
 * Rule: Strictly <= 300 lines.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { postVoucher } from '../postVoucher';
import { cancelVoucher } from '../cancelVoucher';
import { assertVoucherNotLocked } from '../lockDates';
import {
  ALLOWED_PROPOSAL_TYPES,
  ALLOWED_PROPOSAL_VOUCHER_TYPES,
  PROPOSAL_HIGH_VALUE_PAISE,
  type CreateProposalInput,
  type PostProposalItemResult,
  type PostProposalsOptions,
  type ProposalPayload,
  type ProposedEntryRecord,
  type StockOpeningSetPayload,
  type VoucherDraftPayload
} from './proposalTypes';

export function validateProposalInput(input: CreateProposalInput): void {
  if (!ALLOWED_PROPOSAL_TYPES.has(input.proposalType)) {
    throw new Error(`Disallowed proposal type "${input.proposalType}". Only voucherDraft and stockOpeningSet are permitted.`);
  }
  if (!input.sourceId || !input.rowKey) {
    throw new Error('Proposal requires sourceId and rowKey for deduplication.');
  }
  if (input.proposalType === 'voucherDraft') {
    const p = input.payload as VoucherDraftPayload;
    if (!ALLOWED_PROPOSAL_VOUCHER_TYPES.has(p.voucherType)) {
      throw new Error(`Voucher type "${p.voucherType}" is not allowed in proposals.`);
    }
    if (!p.date || !Array.isArray(p.entries) || p.entries.length < 2) {
      throw new Error('voucherDraft requires a valid date and at least 2 Dr/Cr entries.');
    }
    let dr = 0;
    let cr = 0;
    for (const e of p.entries) {
      const amt = Math.round(e.amountPaise || 0);
      if (!e.ledgerId || amt <= 0) throw new Error('Every proposal entry must have a ledgerId and positive integer paise amount.');
      if (e.type === 'Dr') dr += amt;
      else if (e.type === 'Cr') cr += amt;
      else throw new Error(`Invalid entry side "${e.type}".`);
    }
    if (dr !== cr) {
      throw new Error(`Proposal voucherDraft is unbalanced: Dr (${dr}) != Cr (${cr}).`);
    }
  } else {
    const p = input.payload as StockOpeningSetPayload;
    if (!p.itemId) throw new Error('stockOpeningSet requires itemId.');
    if (!Number.isInteger(p.newOpeningQtyMilli) || p.newOpeningQtyMilli < 0) {
      throw new Error('newOpeningQtyMilli must be a non-negative integer (qty_milli).');
    }
    if (!Number.isInteger(p.newOpeningValuePaise) || p.newOpeningValuePaise < 0) {
      throw new Error('newOpeningValuePaise must be a non-negative integer (paise).');
    }
  }
}

function rowToRecord(r: any): ProposedEntryRecord {
  return {
    id: r.id,
    sourceType: r.source_type,
    sourceId: r.source_id,
    rowKey: r.row_key,
    period: r.period || '',
    proposalType: r.proposal_type,
    reason: r.reason || '',
    payload: JSON.parse(r.payload_json),
    status: r.status,
    createdAt: r.created_at,
    decidedBy: r.decided_by ?? null,
    decidedAt: r.decided_at ?? null,
    postedVoucherId: r.posted_voucher_id ?? null,
    errorText: r.error_text ?? null
  };
}

export function createProposals(
  db: SqliteDatabase,
  inputs: CreateProposalInput[]
): { createdCount: number; skippedDuplicates: number; ids: string[] } {
  if (inputs.length > 200) {
    throw new Error('A single run may not create more than 200 proposals.');
  }
  let createdCount = 0;
  let skippedDuplicates = 0;
  const ids: string[] = [];

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO proposed_entries
      (id, source_type, source_id, row_key, period, proposal_type, reason, payload_json, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft')
  `);

  const runTx = db.transaction(() => {
    for (const item of inputs) {
      validateProposalInput(item);
      const id = `prop_${crypto.randomUUID()}`;
      let payload: ProposalPayload = item.payload;
      if (item.proposalType === 'stockOpeningSet') {
        const sp = item.payload as StockOpeningSetPayload;
        const cur = db
          .prepare('SELECT name, opening_qty_milli, opening_value_paise FROM stock_items WHERE id = ?')
          .get(sp.itemId) as { name?: string; opening_qty_milli?: number; opening_value_paise?: number } | undefined;
        payload = {
          ...sp,
          itemName: sp.itemName || cur?.name || sp.itemId,
          oldOpeningQtyMilli: cur?.opening_qty_milli ?? sp.oldOpeningQtyMilli ?? 0,
          oldOpeningValuePaise: cur?.opening_value_paise ?? sp.oldOpeningValuePaise ?? 0
        };
      }
      const res = insertStmt.run(
        id,
        item.sourceType,
        item.sourceId,
        item.rowKey,
        item.period || '',
        item.proposalType,
        item.reason || '',
        JSON.stringify(payload)
      );
      if (res.changes > 0) {
        createdCount += 1;
        ids.push(id);
      } else {
        skippedDuplicates += 1;
      }
    }
  });
  runTx();
  return { createdCount, skippedDuplicates, ids };
}

export function listProposals(
  db: SqliteDatabase,
  filter?: { status?: string; sourceType?: string }
): ProposedEntryRecord[] {
  const where: string[] = [];
  const params: any[] = [];
  if (filter?.status && filter.status !== 'all') {
    where.push('status = ?');
    params.push(filter.status);
  }
  if (filter?.sourceType) {
    where.push('source_type = ?');
    params.push(filter.sourceType);
  }
  const sql = `SELECT * FROM proposed_entries ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 500`;
  const rows = db.prepare(sql).all(...params) as any[];
  return rows.map(rowToRecord);
}

export function countPendingProposals(db: SqliteDatabase): number {
  try {
    const row = db.prepare("SELECT COUNT(*) AS cnt FROM proposed_entries WHERE status = 'draft'").get() as { cnt: number };
    return row?.cnt || 0;
  } catch {
    return 0;
  }
}

export function editProposal(
  db: SqliteDatabase,
  id: string,
  patch: { reason?: string; payload?: ProposalPayload }
): ProposedEntryRecord {
  const existing = db.prepare('SELECT * FROM proposed_entries WHERE id = ?').get(id) as any;
  if (!existing) throw new Error(`Proposal "${id}" not found.`);
  if (existing.status !== 'draft') throw new Error('Only draft proposals can be edited.');

  const nextPayload = patch.payload ?? JSON.parse(existing.payload_json);
  const nextReason = patch.reason ?? existing.reason;
  validateProposalInput({
    sourceType: existing.source_type,
    sourceId: existing.source_id,
    rowKey: existing.row_key,
    period: existing.period,
    proposalType: existing.proposal_type,
    reason: nextReason,
    payload: nextPayload
  });

  db.prepare('UPDATE proposed_entries SET reason = ?, payload_json = ? WHERE id = ?')
    .run(nextReason, JSON.stringify(nextPayload), id);
  return rowToRecord(db.prepare('SELECT * FROM proposed_entries WHERE id = ?').get(id));
}

export function rejectProposal(
  db: SqliteDatabase,
  id: string,
  performedBy: string = 'owner'
): boolean {
  const res = db
    .prepare("UPDATE proposed_entries SET status = 'rejected', decided_by = ?, decided_at = datetime('now') WHERE id = ? AND status = 'draft'")
    .run(performedBy, id);
  return res.changes > 0;
}

function postSingleProposal(
  db: SqliteDatabase,
  row: any,
  opts: PostProposalsOptions
): PostProposalItemResult {
  const performedBy = opts.performedBy || 'owner';
  const payload = JSON.parse(row.payload_json);

  if (row.proposal_type === 'voucherDraft') {
    const vp = payload as VoucherDraftPayload;
    const totalPaise = vp.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + Math.round(e.amountPaise || 0), 0);
    if (totalPaise >= PROPOSAL_HIGH_VALUE_PAISE && !opts.confirmHighValue) {
      throw new Error(`High-value proposal (₹${(totalPaise / 100).toFixed(2)}) requires explicit confirmation.`);
    }
    assertVoucherNotLocked(db, { voucherDate: vp.date, voucherType: vp.voucherType, userId: performedBy });
    const vRes = postVoucher(db, {
      voucherType: vp.voucherType,
      date: vp.date,
      narration: `[${row.source_type}:${row.source_id}] ${vp.narration || row.reason}`.trim(),
      referenceNo: vp.referenceNo,
      entries: vp.entries.map((e) => ({ ledgerId: e.ledgerId, type: e.type, amountPaise: Math.round(e.amountPaise) })),
      performedBy
    } as any);
    if (!vRes.success || !vRes.voucherId) {
      throw new Error(vRes.error || 'Voucher posting failed.');
    }
    db.prepare(
      "UPDATE proposed_entries SET status = 'posted', decided_by = ?, decided_at = datetime('now'), posted_voucher_id = ?, error_text = NULL WHERE id = ?"
    ).run(performedBy, vRes.voucherId, row.id);
    return { id: row.id, ok: true, postedVoucherId: vRes.voucherId };
  }

  // stockOpeningSet
  const sp = payload as StockOpeningSetPayload;
  if (sp.newOpeningValuePaise >= PROPOSAL_HIGH_VALUE_PAISE && !opts.confirmHighValue) {
    throw new Error('High-value stock opening adjustment requires explicit confirmation.');
  }
  const cur = db
    .prepare('SELECT opening_qty_milli, opening_value_paise FROM stock_items WHERE id = ?')
    .get(sp.itemId) as { opening_qty_milli: number; opening_value_paise: number } | undefined;
  if (!cur) throw new Error(`Stock item "${sp.itemId}" not found.`);

  const snapshot = {
    itemId: sp.itemId,
    oldOpeningQtyMilli: cur.opening_qty_milli,
    oldOpeningValuePaise: cur.opening_value_paise
  };
  db.prepare('UPDATE stock_items SET opening_qty_milli = ?, opening_value_paise = ? WHERE id = ?')
    .run(sp.newOpeningQtyMilli, sp.newOpeningValuePaise, sp.itemId);
  db.prepare(
    "UPDATE proposed_entries SET status = 'posted', decided_by = ?, decided_at = datetime('now'), undo_snapshot_json = ?, error_text = NULL WHERE id = ?"
  ).run(performedBy, JSON.stringify(snapshot), row.id);
  return { id: row.id, ok: true };
}

export function postProposals(
  db: SqliteDatabase,
  ids: string[],
  opts: PostProposalsOptions = {}
): PostProposalItemResult[] {
  const results: PostProposalItemResult[] = [];
  const runOne = (id: string) => {
    const row = db.prepare('SELECT * FROM proposed_entries WHERE id = ?').get(id) as any;
    if (!row) return { id, ok: false, error: 'Proposal not found.' };
    if (row.status !== 'draft') return { id, ok: false, error: `Proposal is already ${row.status}.` };
    return postSingleProposal(db, row, opts);
  };

  if (opts.allOrNothing) {
    const tx = db.transaction(() => {
      for (const id of ids) results.push(runOne(id));
    });
    tx();
    return results;
  }

  for (const id of ids) {
    try {
      results.push(db.transaction(() => runOne(id))());
    } catch (err: any) {
      const msg = err?.message || String(err);
      db.prepare("UPDATE proposed_entries SET status = 'failed', error_text = ? WHERE id = ?").run(msg, id);
      results.push({ id, ok: false, error: msg });
    }
  }
  return results;
}

export function undoProposal(
  db: SqliteDatabase,
  id: string,
  performedBy: string = 'owner'
): { ok: boolean; error?: string } {
  const row = db.prepare('SELECT * FROM proposed_entries WHERE id = ?').get(id) as any;
  if (!row || row.status !== 'posted') {
    return { ok: false, error: 'Only posted proposals can be undone.' };
  }
  if (row.proposal_type === 'voucherDraft' && row.posted_voucher_id) {
    const cRes = cancelVoucher(db, row.posted_voucher_id, `Undo proposal ${id}`, performedBy);
    if (!cRes.success) return { ok: false, error: cRes.error || 'Could not cancel voucher.' };
  } else if (row.proposal_type === 'stockOpeningSet' && row.undo_snapshot_json) {
    const snap = JSON.parse(row.undo_snapshot_json);
    db.prepare('UPDATE stock_items SET opening_qty_milli = ?, opening_value_paise = ? WHERE id = ?')
      .run(snap.oldOpeningQtyMilli, snap.oldOpeningValuePaise, snap.itemId);
  }
  db.prepare("UPDATE proposed_entries SET status = 'undone', decided_by = ?, decided_at = datetime('now') WHERE id = ?")
    .run(performedBy, id);
  return { ok: true };
}
