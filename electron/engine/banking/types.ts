/**
 * LekhaPro: Banking & Cash Types
 * Rule: Strictly < 300 lines.
 */

export type ChequeStatus = 'issued' | 'presented' | 'cleared' | 'bounced' | 'cancelled' | 'stale';

export interface ChequeBook {
  id: string;
  ledger_id: string;
  book_name: string | null;
  series_from: number;
  series_to: number;
  width: number;
  next_cheque_no: number;
  status: 'active' | 'exhausted' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface ChequeRegisterItem {
  id: string;
  bank_ledger_id: string;
  cheque_book_id: string | null;
  cheque_no: string;
  voucher_id: string | null;
  voucher_entry_id: string | null;
  date: string;
  payee: string;
  amount_paise: number;
  status: ChequeStatus;
  clearing_date: string | null;
  bounce_reason: string | null;
  is_post_dated: number;
  created_at: string;
  updated_at: string;
}

export interface BankReconRecord {
  id: string;
  voucher_entry_id: string;
  bank_ledger_id: string;
  bank_date: string;
  statement_ref: string | null;
  reconciled_at: string;
  reconciled_by: string | null;
}

export interface BrsStatement {
  bankLedgerId: string;
  bankLedgerName: string;
  asOfDate: string;
  balanceAsPerBooksPaise: number;
  amountsNotCreditedByBankPaise: number;
  unclearedChequesIssuedPaise: number;
  balanceAsPerBankPaise: number;
  differencePaise: number;
  unreconciledEntries: Array<{
    entryId: string;
    voucherId: string;
    voucherNumber: string;
    date: string;
    type: 'Dr' | 'Cr';
    amountPaise: number;
    narration: string | null;
    partyName?: string;
    chequeNo?: string;
  }>;
}

export interface RawStatementLineInput {
  date: string;
  description: string;
  refNo?: string;
  withdrawalPaise?: number;
  depositPaise?: number;
  balancePaise?: number;
}

export interface StatementLineRecord {
  id: string;
  bank_ledger_id: string;
  line_hash: string;
  txn_date: string;
  value_date: string | null;
  description: string;
  ref_no: string | null;
  withdrawal_paise: number;
  deposit_paise: number;
  balance_paise: number | null;
  status: 'unmatched' | 'matched' | 'created';
  matched_entry_id: string | null;
  confidence_score: number | null;
  created_at: string;
}

export interface MatchRecommendation {
  statementLineId: string;
  voucherEntryId: string;
  confidence: number;
  reason: string;
}

export interface AutoMatchResult {
  totalStatementLines: number;
  matchedCount: number;
  unmatchedCount: number;
  matchPercentage: number;
  matches: MatchRecommendation[];
}

export interface ChequeLayoutCoordinates {
  date: { x: number; y: number; letterSpacing?: number };
  payee: { x: number; y: number; maxWidth?: number };
  amountFigures: { x: number; y: number };
  amountWordsLine1: { x: number; y: number };
  amountWordsLine2?: { x: number; y: number };
  crossing?: { x: number; y: number; text?: string };
}

export interface ChequePrintConfig {
  id: string;
  bank_ledger_id: string;
  bank_name: string;
  layout_json: string;
  created_at: string;
  updated_at: string;
}

export interface CashDenominations {
  note2000?: number;
  note500?: number;
  note200?: number;
  note100?: number;
  note50?: number;
  note20?: number;
  note10?: number;
  note5?: number;
  coins?: number;
}

export interface CashCountRecord {
  id: string;
  cash_ledger_id: string;
  date: string;
  total_physical_paise: number;
  system_balance_paise: number;
  discrepancy_paise: number;
  narration: string | null;
  verified_by: string | null;
  created_at: string;
}

export interface VendorPaymentRow {
  payeeName: string;
  accountNo: string;
  ifsc: string;
  amountPaise: number;
  remarks: string;
}
