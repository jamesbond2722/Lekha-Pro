/**
 * LekhaPro: Year-End Depreciation Check & One-Click Entry Provider (G4B)
 * Compares Books or Income-Tax depreciation against booked depreciation,
 * builds a balanced Journal entry, posts via `postVoucher`, and locks against
 * duplicate posting for the same FY and basis unless the voucher is cancelled.
 * Rule: Strictly < 300 lines. Zero floating point for money.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { fetchFixedAssetSourceSnapshot, type FixedAssetLedgerScheduleRow } from '../fixedAssets/fixedAssetSource';
import { computeIncomeTaxScheduleFromSnapshot } from '../fixedAssets/itDepreciationEngine';
import { computeBooksScheduleFromSnapshot } from '../fixedAssets/booksDepreciationEngine';
import {
  postSuggestedYearEndEntry,
  type PostSuggestionResult,
  type SuggestedEntry,
  type SuggestedVoucherLine,
  type YearEndSuggestionContext
} from './suggestionEngine';

export interface DepreciationComparisonSummary {
  fyId: string;
  booksDepreciationPaise: number;
  incomeTaxDepreciationPaise: number;
  differencePaise: number;
  alreadyBookedPaise: number;
  selectedBasis: 'books' | 'income_tax';
  checkStatus: 'DONE' | 'PARTLY_BOOKED' | 'NOT_BOOKED' | 'OVER_BOOKED' | 'NOT_APPLICABLE';
}

function resolveOrCreateDepreciationLedgers(db: SqliteDatabase): {
  depExpenseLedger: { id: string; name: string };
  accumDepLedger: { id: string; name: string };
} {
  let depExpense = db.prepare(`
    SELECT l.id, l.name FROM ledgers l JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1 AND (g.fs_line_code = 'PL.IV.DEP' OR LOWER(l.name) LIKE '%depreciation%') AND g.nature IN ('Expense', 'Expenses')
    LIMIT 1
  `).get() as { id: string; name: string } | undefined
    || (db.prepare("SELECT id, name FROM ledgers WHERE LOWER(name) = 'depreciation & amortisation' LIMIT 1").get() as { id: string; name: string } | undefined);

  if (!depExpense) {
    const expGroup = (db.prepare("SELECT id FROM account_groups WHERE fs_line_code = 'PL.IV.DEP' OR nature IN ('Expense', 'Expenses') OR LOWER(name) LIKE '%expense%' ORDER BY CASE WHEN fs_line_code = 'PL.IV.DEP' THEN 0 ELSE 1 END LIMIT 1").get() as { id: string } | undefined)
      || (db.prepare('SELECT id FROM account_groups LIMIT 1').get() as { id: string } | undefined);
    const newId = `led_dep_exp_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active, created_at, updated_at) VALUES (?, 'Depreciation & Amortisation', ?, 0, 'Dr', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`).run(newId, expGroup?.id || 'grp_indirect_expenses');
    depExpense = { id: newId, name: 'Depreciation & Amortisation' };
  }

  let accumDep = db.prepare(`
    SELECT l.id, l.name FROM ledgers l JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1 AND LOWER(l.name) LIKE '%accumulated depreciation%' LIMIT 1
  `).get() as { id: string; name: string } | undefined
    || (db.prepare("SELECT id, name FROM ledgers WHERE LOWER(name) = 'accumulated depreciation' LIMIT 1").get() as { id: string; name: string } | undefined);

  if (!accumDep) {
    const faGroup = (db.prepare("SELECT id FROM account_groups WHERE LOWER(name) LIKE '%accumulated depreciation%' OR fs_line_code IN ('BS.A.NC.PPE', 'SCH3.BS.A.PPE') OR nature IN ('Asset', 'Assets') OR LOWER(name) LIKE '%fixed asset%' LIMIT 1").get() as { id: string } | undefined)
      || (db.prepare('SELECT id FROM account_groups LIMIT 1').get() as { id: string } | undefined);
    const newAccumId = `led_accum_dep_${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active, created_at, updated_at) VALUES (?, 'Accumulated Depreciation', ?, 0, 'Cr', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`).run(newAccumId, faGroup?.id || 'grp_fixed_assets');
    accumDep = { id: newAccumId, name: 'Accumulated Depreciation' };
  }

  return { depExpenseLedger: depExpense, accumDepLedger: accumDep };
}

function getActivePostedRun(db: SqliteDatabase, fyId: string, basis: 'books' | 'income_tax') {
  const hasTable = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'yearend_suggestion_runs'").get();
  if (!hasTable) return undefined;
  const run = db.prepare(`
    SELECT r.id, r.voucher_id, v.voucher_number, r.amount_paise AS posted_paise, v.is_cancelled
    FROM yearend_suggestion_runs r LEFT JOIN vouchers v ON r.voucher_id = v.id
    WHERE r.fy_id = ? AND r.suggestion_id = ? AND r.status = 'POSTED'
    ORDER BY r.acted_at DESC LIMIT 1
  `).get(fyId, `depreciation_${fyId}_${basis}`) as any;
  if (!run || run.is_cancelled === 1) return undefined;
  return { id: run.id, voucher_id: run.voucher_id, voucher_number: run.voucher_number || '', posted_paise: run.posted_paise };
}

function buildProposedDepreciationLines(
  rows: FixedAssetLedgerScheduleRow[],
  diffFromExpected: number,
  creditMode: 'ACCUMULATED_DEP' | 'DIRECT_ASSET',
  depExpenseLedger: { id: string; name: string },
  accumDepLedger: { id: string; name: string }
): SuggestedVoucherLine[] {
  const deltaAbs = Math.abs(diffFromExpected);
  if (diffFromExpected < 0) {
    return [
      { ledgerId: accumDepLedger.id, ledgerName: accumDepLedger.name, type: 'Dr', amountPaise: deltaAbs },
      { ledgerId: depExpenseLedger.id, ledgerName: depExpenseLedger.name, type: 'Cr', amountPaise: deltaAbs }
    ];
  }
  const lines: SuggestedVoucherLine[] = [{ ledgerId: depExpenseLedger.id, ledgerName: depExpenseLedger.name, type: 'Dr', amountPaise: deltaAbs }];
  const assetRows = creditMode === 'DIRECT_ASSET' ? rows.filter((r) => !r.isAccumulatedDepLedger && r.closingBeforeDepRunPaise > 0) : [];
  if (assetRows.length > 0) {
    let remaining = deltaAbs;
    const totalBase = assetRows.reduce((s, r) => s + r.closingBeforeDepRunPaise, 0);
    assetRows.forEach((ar, idx) => {
      const share = idx === assetRows.length - 1 ? remaining : Math.round((deltaAbs * ar.closingBeforeDepRunPaise) / totalBase);
      remaining -= share;
      if (share > 0) lines.push({ ledgerId: ar.ledgerId, ledgerName: ar.ledgerName, type: 'Cr', amountPaise: share });
    });
  } else {
    lines.push({ ledgerId: accumDepLedger.id, ledgerName: accumDepLedger.name, type: 'Cr', amountPaise: deltaAbs });
  }
  return lines;
}

export function buildDepreciationSuggestion(
  db: SqliteDatabase,
  ctx: YearEndSuggestionContext
): { suggestion: SuggestedEntry; comparison: DepreciationComparisonSummary } {
  const basis = ctx.preferredBasis || 'books';
  const tolerancePaise = ctx.tolerancePaise ?? 100;
  const creditMode = ctx.creditMode || 'ACCUMULATED_DEP';

  const snapshot = fetchFixedAssetSourceSnapshot(db, ctx.fyId);
  const booksSched = computeBooksScheduleFromSnapshot(snapshot);
  const itSched = computeIncomeTaxScheduleFromSnapshot(db, snapshot);

  const expectedPaise = basis === 'books' ? booksSched.totalDepreciationPaise : itSched.totalAllowableDepreciationPaise;
  const alreadyBookedPaise = snapshot.rows.reduce((sum, r) => sum + r.bookedDepreciationPaise, 0);
  const activeRun = getActivePostedRun(db, ctx.fyId, basis);
  const diffFromExpected = expectedPaise - alreadyBookedPaise;

  let checkStatus: DepreciationComparisonSummary['checkStatus'] = 'NOT_BOOKED';
  if (snapshot.rows.length === 0 || (booksSched.totalDepreciationPaise === 0 && itSched.totalAllowableDepreciationPaise === 0)) {
    checkStatus = 'NOT_APPLICABLE';
  } else if (Math.abs(diffFromExpected) <= tolerancePaise) {
    checkStatus = 'DONE';
  } else if (alreadyBookedPaise > 0 && diffFromExpected > tolerancePaise) {
    checkStatus = 'PARTLY_BOOKED';
  } else if (diffFromExpected < -tolerancePaise) {
    checkStatus = 'OVER_BOOKED';
  }

  const { depExpenseLedger, accumDepLedger } = resolveOrCreateDepreciationLedgers(db);
  const deltaAbs = Math.abs(diffFromExpected);
  const proposedLines =
    checkStatus !== 'DONE' && checkStatus !== 'NOT_APPLICABLE' && deltaAbs > tolerancePaise
      ? buildProposedDepreciationLines(snapshot.rows, diffFromExpected, creditMode, depExpenseLedger, accumDepLedger)
      : [];

  const basisLabel = basis === 'books' ? 'Books Schedule' : 'Income-Tax Schedule';
  const status: SuggestedEntry['status'] = activeRun
    ? 'posted'
    : checkStatus === 'DONE' || checkStatus === 'NOT_APPLICABLE'
      ? 'not_needed'
      : 'suggested';

  const suggestion: SuggestedEntry = {
    id: `depreciation_${ctx.fyId}_${basis}`,
    providerId: 'depreciation_provider',
    title: `Year-End Depreciation (${basisLabel})`,
    whyInPlainEnglish: activeRun
      ? `Depreciation already posted as voucher ${activeRun.voucher_number}.`
      : checkStatus === 'DONE'
        ? `Depreciation for ${ctx.fyId} is already booked within tolerance.`
        : checkStatus === 'NOT_APPLICABLE'
          ? 'No depreciable fixed assets found for this financial year.'
          : `${basisLabel} depreciation is ₹${(expectedPaise / 100).toFixed(2)}; booked so far is ₹${(alreadyBookedPaise / 100).toFixed(2)}.`,
    sourceModule: 'fixed_assets',
    status,
    severity: status === 'suggested' ? 'warning' : 'info',
    basis,
    amountPaise: status === 'suggested' ? deltaAbs : expectedPaise,
    voucherDate: snapshot.endDate,
    narration: `Being depreciation for ${ctx.fyId} as per ${basisLabel}`,
    referenceKey: `DEP-${ctx.fyId.toUpperCase()}`,
    proposedLines,
    postedVoucherId: activeRun?.voucher_id,
    postedVoucherNumber: activeRun?.voucher_number,
    linkToScreen: 'fixed_assets',
    meta: { booksDepreciationPaise: booksSched.totalDepreciationPaise, incomeTaxDepreciationPaise: itSched.totalAllowableDepreciationPaise, alreadyBookedPaise, checkStatus }
  };

  return {
    suggestion,
    comparison: {
      fyId: ctx.fyId,
      booksDepreciationPaise: booksSched.totalDepreciationPaise,
      incomeTaxDepreciationPaise: itSched.totalAllowableDepreciationPaise,
      differencePaise: booksSched.totalDepreciationPaise - itSched.totalAllowableDepreciationPaise,
      alreadyBookedPaise,
      selectedBasis: basis,
      checkStatus
    }
  };
}

export const depreciationSuggestionProvider = (db: SqliteDatabase, ctx: YearEndSuggestionContext): SuggestedEntry[] => [
  buildDepreciationSuggestion(db, ctx).suggestion
];

export function postYearEndDepreciationEntry(
  db: SqliteDatabase,
  params: { fyId: string; basis: 'books' | 'income_tax'; creditMode?: 'ACCUMULATED_DEP' | 'DIRECT_ASSET'; userId?: string }
): PostSuggestionResult {
  const existing = getActivePostedRun(db, params.fyId, params.basis);
  if (existing) {
    return { success: false, error: `Depreciation for ${params.fyId} (${params.basis}) was already posted as voucher ${existing.voucher_number}. Cancel that voucher first to re-post.` };
  }

  const { suggestion } = buildDepreciationSuggestion(db, { fyId: params.fyId, preferredBasis: params.basis, creditMode: params.creditMode });
  if (suggestion.status !== 'suggested' || suggestion.proposedLines.length === 0) {
    return { success: false, error: 'No pending depreciation adjustment to post for this year and basis.' };
  }

  return postSuggestedYearEndEntry(db, {
    fyId: params.fyId,
    suggestion,
    userId: params.userId,
    onAfterVoucherPosted: (txDb, voucherId, voucherNumber) => {
      const hasTable = txDb.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'fixed_asset_depreciation_runs'").get();
      if (hasTable) {
        txDb.prepare(`
          INSERT INTO fixed_asset_depreciation_runs (id, fy_id, basis, run_kind, expected_paise, posted_paise, voucher_id, voucher_number, credit_mode, is_reversed, created_by)
          VALUES (?, ?, ?, 'FULL_YEAR', ?, ?, ?, ?, ?, 0, ?)
        `).run(`fadep_${crypto.randomUUID()}`, params.fyId, params.basis, suggestion.amountPaise, suggestion.amountPaise, voucherId, voucherNumber, params.creditMode || 'ACCUMULATED_DEP', params.userId || 'admin');
      }
    }
  });
}
