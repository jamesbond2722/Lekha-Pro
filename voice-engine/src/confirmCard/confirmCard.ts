// path: voice-engine/src/confirmCard/confirmCard.ts
import type { ParsedCommand } from '../intents/command';
import type { MatchSpokenPartyResult } from '../entities/matchLedger';

export interface ConfirmCard {
  voucherType: 'Receipt' | 'Payment' | 'Query';
  partyName: string | null;
  partyCandidates?: { ledgerId: string; ledgerName: string; score: number }[];
  partyNeedsChoice: boolean;
  amountPaise: number | null;
  amountWords: string;
  amountNeedsConfirm: boolean;
  mode: 'cash' | 'bank' | 'upi' | 'cheque' | 'neft' | 'online' | null;
  modeLedgerName: string | null;
  dateIso: string | null;
  dateIsDefault: boolean;
  narration: string | null;
  intent: string;
  issues: string[];
  canPost: boolean;
  blocks: string[];
}

const HARD_AMOUNT_LIMIT_PAISE = 1_00_000 * 100;

export function buildConfirmCard(cmd: ParsedCommand, match: MatchSpokenPartyResult, today: string): ConfirmCard {
  const blocks: string[] = [];
  const issues: string[] = [];

  const isDraft = cmd.intent === 'DRAFT_RECEIPT' || cmd.intent === 'DRAFT_PAYMENT';
  const voucherType: ConfirmCard['voucherType'] =
    cmd.intent === 'DRAFT_RECEIPT' ? 'Receipt'
      : cmd.intent === 'DRAFT_PAYMENT' ? 'Payment'
        : 'Query';

  const amountPaise = typeof cmd.slots.amount?.value === 'number' ? cmd.slots.amount.value : null;
  const amountConf = cmd.slots.amount?.confidence ?? 0;
  const amountNeedsConfirm = amountConf < 0.75;
  if (amountNeedsConfirm && amountPaise !== null) blocks.push('Confirm the amount by typing it again.');
  if (amountPaise === null) blocks.push('Amount is missing.');

  const partyNeedsChoice = match.needsChoice || !match.best;
  if (isDraft && partyNeedsChoice) blocks.push('Choose the correct party.');

  const mode = (cmd.slots.mode?.value as ConfirmCard['mode']) ?? null;
  if (isDraft && !mode) blocks.push('Choose cash or bank.');

  const dateRaw = (cmd.slots.date?.value as string | undefined) ?? null;
  const dateIsDefault = !dateRaw;
  const dateIso = dateRaw ?? today;
  if (isDraft && dateIsDefault) issues.push('Using today\'s date by default.');

  if (isDraft && amountPaise !== null && Math.abs(amountPaise) > HARD_AMOUNT_LIMIT_PAISE) {
    blocks.push('Amount is above the safety limit; re-type the amount to confirm.');
  }

  if (cmd.slots.amount?.alternatives && cmd.slots.amount.alternatives.length) {
    issues.push('Amount has alternative readings: ' + cmd.slots.amount.alternatives.map(a => String(a.value)).join(' / '));
  }

  if (cmd.warnings.length) {
    issues.push(...cmd.warnings);
  }
  issues.push(...match.issues.map(i => i.message));

  const canPost = isDraft && blocks.length === 0;

  return {
    voucherType,
    partyName: match.best?.ledgerName ?? null,
    partyCandidates: match.candidates.length > 1 ? match.candidates.map(c => ({ ledgerId: c.ledgerId, ledgerName: c.ledgerName, score: c.score })) : undefined,
    partyNeedsChoice,
    amountPaise,
    amountWords: paiseToWords(amountPaise),
    amountNeedsConfirm,
    mode,
    modeLedgerName: mode === 'cash' ? 'Cash' : mode === 'bank' || mode === 'neft' || mode === 'cheque' ? 'Bank' : mode === 'upi' || mode === 'online' ? 'Bank' : null,
    dateIso,
    dateIsDefault,
    narration: (cmd.slots.narration?.value as string | undefined) ?? null,
    intent: cmd.intent,
    issues,
    canPost,
    blocks,
  };
}

function paiseToWords(paise: number | null): string {
  if (paise === null) return '(missing)';
  const sign = paise < 0 ? 'minus ' : '';
  const abs = Math.abs(paise);
  const rs = Math.floor(abs / 100);
  const p = abs % 100;
  return `${sign}Rupees ${groupIndian(rs)}${p ? ' and ' + String(p).padStart(2, '0') + ' Paise' : ''} Only`;
}

function groupIndian(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
}
