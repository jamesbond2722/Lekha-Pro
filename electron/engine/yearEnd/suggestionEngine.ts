/**
 * LekhaPro: General Year-End Suggested Entries Framework (G9)
 * Rule 20: Year-end entries are suggestions, never silent. Every posting goes
 * through `postVoucher` inside one SQLite transaction with Total Dr === Total Cr.
 * Rule: Strictly < 300 lines. All amounts in integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { postVoucher } from '../postVoucher';
import { withAudit } from '../audit/withAudit';

export interface SuggestedVoucherLine {
  ledgerId: string;
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
  narration?: string;
}

export interface SuggestedEntry {
  id: string;
  providerId: string;
  title: string;
  whyInPlainEnglish: string;
  sourceModule: string;
  status: 'not_needed' | 'suggested' | 'posted' | 'dismissed';
  severity: 'info' | 'warning';
  basis: 'books' | 'income_tax' | 'statutory';
  amountPaise: number;
  voucherDate: string;
  narration: string;
  referenceKey: string;
  proposedLines: SuggestedVoucherLine[];
  postedVoucherId?: string;
  postedVoucherNumber?: string;
  linkToScreen?: string;
  meta?: Record<string, unknown>;
}

export interface YearEndSuggestionContext {
  fyId: string;
  preferredBasis?: 'books' | 'income_tax';
  creditMode?: 'ACCUMULATED_DEP' | 'DIRECT_ASSET';
  tolerancePaise?: number;
}

export type YearEndSuggestionProvider = (
  db: SqliteDatabase,
  ctx: YearEndSuggestionContext
) => SuggestedEntry[];

export interface PostSuggestionResult {
  success: boolean;
  voucherId?: string;
  voucherNumber?: string;
  error?: string;
}

export function collectYearEndSuggestions(
  db: SqliteDatabase,
  providers: YearEndSuggestionProvider[],
  ctx: YearEndSuggestionContext
): SuggestedEntry[] {
  const all: SuggestedEntry[] = [];
  for (const provider of providers) {
    all.push(...provider(db, ctx));
  }
  return all;
}

export function postSuggestedYearEndEntry(
  db: SqliteDatabase,
  params: {
    fyId: string;
    suggestion: SuggestedEntry;
    userId?: string;
    onAfterVoucherPosted?: (db: SqliteDatabase, voucherId: string, voucherNumber: string) => void;
  }
): PostSuggestionResult {
  const { fyId, suggestion, userId = 'admin', onAfterVoucherPosted } = params;

  if (suggestion.status === 'posted') {
    return { success: false, error: `Suggestion "${suggestion.title}" is already posted.` };
  }
  if (!suggestion.proposedLines || suggestion.proposedLines.length < 2 || suggestion.amountPaise <= 0) {
    return { success: false, error: 'Suggested entry has no positive Debit/Credit lines to post.' };
  }

  let totalDr = 0;
  let totalCr = 0;
  for (const line of suggestion.proposedLines) {
    if (line.type === 'Dr') totalDr += line.amountPaise;
    else totalCr += line.amountPaise;
  }
  if (totalDr !== totalCr || totalDr <= 0) {
    return { success: false, error: `Suggested entry is unbalanced: Dr ${totalDr} paise != Cr ${totalCr} paise.` };
  }

  const runTx = db.transaction((): PostSuggestionResult => {
    const postRes = postVoucher(db, {
      voucherTypeId: 'vtype_journal',
      voucherType: 'Journal',
      date: suggestion.voucherDate,
      referenceNo: suggestion.referenceKey,
      narration: suggestion.narration,
      totalPaise: totalDr,
      performedBy: userId,
      entries: suggestion.proposedLines.map((l) => ({
        ledgerId: l.ledgerId,
        type: l.type,
        amountPaise: l.amountPaise,
        narration: l.narration || suggestion.narration
      }))
    });

    if (!postRes.success || !postRes.voucherId) {
      throw new Error(postRes.error || 'Failed to post year-end suggested journal entry.');
    }

    const vNumber = postRes.voucherNumber || suggestion.referenceKey;
    const hasRunTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'yearend_suggestion_runs'")
      .get();
    if (hasRunTable) {
      db.prepare(`
        INSERT INTO yearend_suggestion_runs (
          id, fy_id, suggestion_id, provider_id, status, amount_paise, voucher_id, acted_by, acted_at
        ) VALUES (?, ?, ?, ?, 'POSTED', ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(`yesug_${crypto.randomUUID()}`, fyId, suggestion.id, suggestion.providerId, totalDr, postRes.voucherId, userId);
    }

    if (onAfterVoucherPosted) {
      onAfterVoucherPosted(db, postRes.voucherId, vNumber);
    }

    return { success: true, voucherId: postRes.voucherId, voucherNumber: vNumber };
  });

  try {
    return runTx();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error posting year-end suggested entry.' };
  }
}

export function dismissSuggestedYearEndEntry(
  db: SqliteDatabase,
  params: { fyId: string; suggestion: SuggestedEntry; reason: string; userId?: string }
): boolean {
  const { fyId, suggestion, reason, userId = 'admin' } = params;
  if (!reason || !reason.trim()) {
    throw new Error('A plain-English reason is required when dismissing a year-end suggestion.');
  }

  return withAudit({
    db,
    entityType: 'yearend_suggestion',
    entityId: `${fyId}:${suggestion.id}`,
    action: 'ALTER',
    loadBefore: () => ({ status: suggestion.status, amountPaise: suggestion.amountPaise }),
    operation: () => {
      const hasRunTable = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'yearend_suggestion_runs'")
        .get();
      if (hasRunTable) {
        db.prepare(`
          INSERT INTO yearend_suggestion_runs (
            id, fy_id, suggestion_id, provider_id, status, amount_paise, dismiss_reason, acted_by, acted_at
          ) VALUES (?, ?, ?, ?, 'DISMISSED', ?, ?, ?, CURRENT_TIMESTAMP)
        `).run(`yesug_${crypto.randomUUID()}`, fyId, suggestion.id, suggestion.providerId, suggestion.amountPaise, reason.trim(), userId);
      }
      return true;
    },
    loadAfter: () => ({ status: 'DISMISSED', reason: reason.trim() }),
    context: { userId, reason: reason.trim() }
  });
}
