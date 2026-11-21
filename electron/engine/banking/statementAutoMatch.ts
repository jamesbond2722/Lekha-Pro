/**
 * LekhaPro: Bank Statement Import & Intelligent Auto-Matching Engine
 * Rule: Strictly < 300 lines.
 * Rule: All amounts integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { reconcileVoucherEntry } from './reconciliationEngine';
import type {
  RawStatementLineInput,
  StatementLineRecord,
  AutoMatchResult,
  MatchRecommendation
} from './types';

export function computeLineHash(
  bankLedgerId: string,
  line: RawStatementLineInput
): string {
  const content = `${bankLedgerId}|${line.date}|${line.description.trim()}|${line.refNo || ''}|${line.withdrawalPaise || 0}|${line.depositPaise || 0}`;
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function importStatementLines(
  db: SqliteDatabase,
  bankLedgerId: string,
  lines: RawStatementLineInput[]
): { importedCount: number; duplicateCount: number } {
  let importedCount = 0;
  let duplicateCount = 0;
  const now = new Date().toISOString();

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO bank_statement_lines (
      id, bank_ledger_id, line_hash, txn_date, value_date,
      description, ref_no, withdrawal_paise, deposit_paise,
      balance_paise, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unmatched', ?)
  `);

  const importTx = db.transaction(() => {
    for (const line of lines) {
      const hash = computeLineHash(bankLedgerId, line);
      const id = `bsl_${crypto.randomUUID()}`;
      const res = insertStmt.run(
        id, bankLedgerId, hash, line.date, line.date,
        line.description, line.refNo || null,
        Math.round(line.withdrawalPaise || 0),
        Math.round(line.depositPaise || 0),
        line.balancePaise !== undefined ? Math.round(line.balancePaise) : null,
        now
      );

      if (res.changes > 0) {
        importedCount++;
      } else {
        duplicateCount++;
      }
    }
  });

  importTx();
  return { importedCount, duplicateCount };
}

export function autoMatchStatementLines(
  db: SqliteDatabase,
  bankLedgerId: string,
  options?: { dateWindowDays?: number; autoApplyThreshold?: number }
): AutoMatchResult {
  const windowDays = options?.dateWindowDays ?? 15;
  const threshold = options?.autoApplyThreshold ?? 80;

  // 1. Fetch unmatched statement lines
  const stmtLines = db.prepare(`
    SELECT * FROM bank_statement_lines
    WHERE bank_ledger_id = ? AND status = 'unmatched'
    ORDER BY txn_date ASC
  `).all(bankLedgerId) as StatementLineRecord[];

  // 2. Fetch unreconciled book entries for this bank
  const bookEntries = db.prepare(`
    SELECT
      ve.id AS entry_id,
      ve.type,
      ve.amount_paise,
      ve.narration,
      v.id AS voucher_id,
      v.voucher_number,
      v.date,
      cq.cheque_no,
      pl.name AS party_name
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    LEFT JOIN bank_recon br ON br.voucher_entry_id = ve.id
    LEFT JOIN cheque_register cq ON cq.voucher_entry_id = ve.id OR cq.voucher_id = v.id
    LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id
    WHERE ve.ledger_id = ?
      AND br.id IS NULL
      AND v.is_cancelled = 0
      AND v.is_optional = 0
    ORDER BY v.date ASC
  `).all(bankLedgerId) as Array<{
    entry_id: string;
    type: 'Dr' | 'Cr';
    amount_paise: number;
    narration: string | null;
    voucher_id: string;
    voucher_number: string;
    date: string;
    cheque_no: string | null;
    party_name: string | null;
  }>;

  const matchedEntryIds = new Set<string>();
  const matches: MatchRecommendation[] = [];

  for (const sLine of stmtLines) {
    const isWithdrawal = sLine.withdrawal_paise > 0;
    const requiredType = isWithdrawal ? 'Cr' : 'Dr';
    const amount = isWithdrawal ? sLine.withdrawal_paise : sLine.deposit_paise;
    const stmtTime = new Date(sLine.txn_date).getTime();

    let bestCandidate: { entryId: string; confidence: number; reason: string } | null = null;

    for (const bEntry of bookEntries) {
      if (matchedEntryIds.has(bEntry.entry_id)) continue;
      if (bEntry.type !== requiredType) continue;
      if (bEntry.amount_paise !== amount) continue;

      const bookTime = new Date(bEntry.date).getTime();
      const diffDays = Math.abs(stmtTime - bookTime) / (1000 * 3600 * 24);
      if (diffDays > windowDays) continue;

      // Check cheque number match
      const chqMatch = sLine.ref_no && bEntry.cheque_no && (
        sLine.ref_no.trim().toLowerCase() === bEntry.cheque_no.trim().toLowerCase() ||
        sLine.description.includes(bEntry.cheque_no.trim())
      );

      // Check narration / party name match
      const partyText = (bEntry.party_name || '').toLowerCase();
      const narrationText = (bEntry.narration || '').toLowerCase();
      const descText = sLine.description.toLowerCase();
      const textMatch = (partyText && descText.includes(partyText)) ||
                        (narrationText && descText.includes(narrationText));

      let confidence = 0;
      let reason = '';

      if (chqMatch && diffDays <= 7) {
        confidence = 100;
        reason = 'Exact amount, cheque number and date window match';
      } else if (chqMatch) {
        confidence = 95;
        reason = 'Amount and cheque number match';
      } else if (textMatch && diffDays <= 7) {
        confidence = 85;
        reason = 'Amount, date window, and party/narration match';
      } else if (diffDays <= 7) {
        confidence = 80;
        reason = 'Amount match within 7 days';
      } else {
        confidence = 70;
        reason = 'Amount match within 15 days';
      }

      if (!bestCandidate || confidence > bestCandidate.confidence) {
        bestCandidate = { entryId: bEntry.entry_id, confidence, reason };
      }
    }

    if (bestCandidate && bestCandidate.confidence >= threshold) {
      matchedEntryIds.add(bestCandidate.entryId);
      matches.push({
        statementLineId: sLine.id,
        voucherEntryId: bestCandidate.entryId,
        confidence: bestCandidate.confidence,
        reason: bestCandidate.reason
      });
    }
  }

  // 3. Apply matches in transaction
  const applyTx = db.transaction(() => {
    for (const match of matches) {
      db.prepare(`
        UPDATE bank_statement_lines SET
          status = 'matched',
          matched_entry_id = ?,
          confidence_score = ?
        WHERE id = ?
      `).run(match.voucherEntryId, match.confidence, match.statementLineId);

      const sLine = stmtLines.find((l) => l.id === match.statementLineId)!;
      reconcileVoucherEntry(db, {
        voucherEntryId: match.voucherEntryId,
        bankLedgerId,
        bankDate: sLine.txn_date,
        statementRef: sLine.ref_no || sLine.description
      });
    }
  });

  applyTx();

  const total = stmtLines.length;
  const matchedCount = matches.length;
  const matchPercentage = total > 0 ? Math.round((matchedCount / total) * 100) : 0;

  return {
    totalStatementLines: total,
    matchedCount,
    unmatchedCount: total - matchedCount,
    matchPercentage,
    matches
  };
}
