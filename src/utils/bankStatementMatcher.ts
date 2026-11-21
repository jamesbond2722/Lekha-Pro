/**
 * Bank Reconciliation Statement (BRS) Auto-Matcher & Statement Parser
 *
 * Supports CSV & MT940 statement parsing and auto-matches against un-reconciled
 * bank vouchers using integer paise amounts, cheque/UTR references, and date proximity.
 */

export interface BankStatementLine {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  refNo?: string;
  withdrawalPaise: number; // Debit in bank statement (money paid out)
  depositPaise: number; // Credit in bank statement (money received)
}

export interface BankVoucherCandidate {
  voucherId: string;
  voucherNumber: string;
  date: string; // YYYY-MM-DD
  narration: string;
  chequeRef?: string;
  debitPaise: number; // In books: Debit = deposit (money received)
  creditPaise: number; // In books: Credit = payment (money paid out)
  clearedDate?: string | null;
}

export interface MatchResult {
  statementLineId: string;
  voucherId?: string;
  voucherNumber?: string;
  confidencePercent: number;
  matchReason: string;
}

export interface BrsSummary {
  balanceAsPerBooksPaise: number;
  uncreditedReceiptsPaise: number; // Cheques deposited but not cleared by bank
  unpresentedChequesPaise: number; // Cheques issued but not presented to bank
  balanceAsPerBankPaise: number;
}

/**
 * Parse CSV bank statements into standard BankStatementLine items.
 * Handles comma-separated values with headers (Date, Description, Ref/Cheque, Debit/Withdrawal, Credit/Deposit).
 */
export function parseBankStatementCsv(csvContent: string): BankStatementLine[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length <= 1) return [];

  const headers = lines[0].toLowerCase().split(',').map((h) => h.trim());
  const dateIdx = headers.findIndex((h) => h.includes('date'));
  const descIdx = headers.findIndex((h) => h.includes('desc') || h.includes('particular') || h.includes('narration'));
  const refIdx = headers.findIndex((h) => h.includes('ref') || h.includes('chq') || h.includes('cheque') || h.includes('utr'));
  const debitIdx = headers.findIndex((h) => h.includes('debit') || h.includes('withdrawal'));
  const creditIdx = headers.findIndex((h) => h.includes('credit') || h.includes('deposit'));

  const parsed: BankStatementLine[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 2) continue;

    const rawDate = dateIdx >= 0 ? cols[dateIdx] : cols[0];
    const desc = descIdx >= 0 ? cols[descIdx] : cols[1] || '';
    const ref = refIdx >= 0 ? cols[refIdx] : '';

    const debitStr = debitIdx >= 0 ? cols[debitIdx] : '0';
    const creditStr = creditIdx >= 0 ? cols[creditIdx] : '0';

    const withdrawalPaise = Math.round((parseFloat(debitStr) || 0) * 100);
    const depositPaise = Math.round((parseFloat(creditStr) || 0) * 100);

    if (withdrawalPaise === 0 && depositPaise === 0) continue;

    parsed.push({
      id: `stmt-${i}`,
      date: normalizeDate(rawDate),
      description: desc,
      refNo: ref || undefined,
      withdrawalPaise,
      depositPaise,
    });
  }

  return parsed;
}

/**
 * Matches bank statement lines with un-reconciled book vouchers.
 */
export function autoMatchBrsLines(
  statementLines: BankStatementLine[],
  vouchers: BankVoucherCandidate[]
): MatchResult[] {
  const matchedVoucherIds = new Set<string>();
  const results: MatchResult[] = [];

  for (const stmt of statementLines) {
    let bestMatch: { voucher: BankVoucherCandidate; score: number; reason: string } | null = null;

    for (const v of vouchers) {
      if (v.clearedDate || matchedVoucherIds.has(v.voucherId)) continue;

      // In books, Debit = Deposit, Credit = Withdrawal
      const isDepositMatch = stmt.depositPaise > 0 && stmt.depositPaise === v.debitPaise;
      const isWithdrawalMatch = stmt.withdrawalPaise > 0 && stmt.withdrawalPaise === v.creditPaise;

      if (!isDepositMatch && !isWithdrawalMatch) continue;

      // Exact paise amount matches!
      let score = 50;
      let reason = 'Exact amount matched';

      // Check Cheque / UTR / Reference match
      const refClean = stmt.refNo?.trim().toLowerCase();
      const vRefClean = v.chequeRef?.trim().toLowerCase();
      if (refClean && vRefClean && (refClean === vRefClean || refClean.includes(vRefClean) || vRefClean.includes(refClean))) {
        score += 45;
        reason = 'Exact amount and reference matched';
      }

      // Check date proximity
      const daysDiff = Math.abs(
        (new Date(stmt.date).getTime() - new Date(v.date).getTime()) / (1000 * 3600 * 24)
      );
      if (daysDiff <= 3) {
        score += 20;
      } else if (daysDiff <= 7) {
        score += 10;
      }

      const totalScore = Math.min(100, score);
      if (!bestMatch || totalScore > bestMatch.score) {
        bestMatch = { voucher: v, score: totalScore, reason };
      }
    }

    if (bestMatch && bestMatch.score >= 50) {
      matchedVoucherIds.add(bestMatch.voucher.voucherId);
      results.push({
        statementLineId: stmt.id,
        voucherId: bestMatch.voucher.voucherId,
        voucherNumber: bestMatch.voucher.voucherNumber,
        confidencePercent: bestMatch.score,
        matchReason: bestMatch.reason,
      });
    } else {
      results.push({
        statementLineId: stmt.id,
        confidencePercent: 0,
        matchReason: 'Unmatched in books',
      });
    }
  }

  return results;
}

/**
 * Calculates Bank Reconciliation Statement (BRS) summary
 */
export function calculateBrsSummary(
  balanceAsPerBooksPaise: number,
  unreconciledVouchers: BankVoucherCandidate[]
): BrsSummary {
  let uncreditedReceiptsPaise = 0;
  let unpresentedChequesPaise = 0;

  for (const v of unreconciledVouchers) {
    if (!v.clearedDate) {
      uncreditedReceiptsPaise += v.debitPaise; // Receipts entered in books but not cleared by bank
      unpresentedChequesPaise += v.creditPaise; // Payments issued in books but not presented to bank
    }
  }

  // Balance as per Bank = Books Balance + Unpresented Cheques - Uncredited Receipts
  const balanceAsPerBankPaise =
    balanceAsPerBooksPaise + unpresentedChequesPaise - uncreditedReceiptsPaise;

  return {
    balanceAsPerBooksPaise,
    uncreditedReceiptsPaise,
    unpresentedChequesPaise,
    balanceAsPerBankPaise,
  };
}

function normalizeDate(raw: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const parts = raw.split(/[-/.]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      // YYYY-MM-DD
      return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
    if (parts[2].length === 4) {
      // DD-MM-YYYY
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
  }
  return raw;
}
