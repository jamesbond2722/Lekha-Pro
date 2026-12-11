/**
 * LekhaPro: Phase P8 — Proposed Entries Types & Strict Whitelist
 * Nothing posts by itself (Rule R2 & R6b).
 */

export type ProposalSourceType = 'plugin' | 'workbench' | 'depreciation';
export type ProposalType = 'voucherDraft' | 'stockOpeningSet';
export type ProposalStatus = 'draft' | 'posted' | 'rejected' | 'failed' | 'undone';

export const ALLOWED_PROPOSAL_TYPES: ReadonlySet<string> = new Set<ProposalType>([
  'voucherDraft',
  'stockOpeningSet'
]);

export const ALLOWED_PROPOSAL_VOUCHER_TYPES: ReadonlySet<string> = new Set([
  'Journal',
  'Contra',
  'Payment',
  'Receipt',
  'Credit Note',
  'Debit Note'
]);

/** High-value safety limit: ₹10,00,000 (100,000,000 paise) requires explicit confirmation. */
export const PROPOSAL_HIGH_VALUE_PAISE = 100_000_000;

export interface VoucherDraftLine {
  ledgerId: string;
  ledgerName?: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
}

export interface VoucherDraftPayload {
  voucherType: 'Journal' | 'Contra' | 'Payment' | 'Receipt' | 'Credit Note' | 'Debit Note';
  date: string;
  narration: string;
  referenceNo?: string;
  entries: VoucherDraftLine[];
}

export interface StockOpeningSetPayload {
  itemId: string;
  itemName?: string;
  newOpeningQtyMilli: number;
  newOpeningValuePaise: number;
  oldOpeningQtyMilli?: number;
  oldOpeningValuePaise?: number;
}

export type ProposalPayload = VoucherDraftPayload | StockOpeningSetPayload;

export interface CreateProposalInput {
  sourceType: ProposalSourceType;
  sourceId: string;
  rowKey: string;
  period?: string;
  proposalType: ProposalType;
  reason: string;
  payload: ProposalPayload;
}

export interface ProposedEntryRecord {
  id: string;
  sourceType: ProposalSourceType;
  sourceId: string;
  rowKey: string;
  period: string;
  proposalType: ProposalType;
  reason: string;
  payload: ProposalPayload;
  status: ProposalStatus;
  createdAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  postedVoucherId: string | null;
  errorText: string | null;
}

export interface PostProposalsOptions {
  performedBy?: string;
  allOrNothing?: boolean;
  confirmHighValue?: boolean;
}

export interface PostProposalItemResult {
  id: string;
  ok: boolean;
  postedVoucherId?: string;
  error?: string;
}
