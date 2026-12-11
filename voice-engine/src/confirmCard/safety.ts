// path: voice-engine/src/confirmCard/safety.ts
// Hard safety rules for voice. This module NEVER stores audio.
// It only enforces: (1) voice creates drafts, not posts; (2) big amounts need a re-type;
// (3) near-duplicate commands within 2 minutes warn; (4) no edit/delete of existing vouchers.

import type { ParsedCommand } from '../intents/command';

export interface SafetyCheckInput {
  cmd: ParsedCommand;
  recentCommands: { intent: string; party: string | null; amount: number | null; at: number }[];
  nowMs: number;
  amountLimitPaise?: number;
  typedAmountConfirmation?: number | null;
}

export interface SafetyCheckResult {
  ok: boolean;
  blocks: string[];
  warnings: string[];
}

const DEFAULT_LIMIT_PAISE = 1_00_000 * 100;
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;

export function checkSafety(input: SafetyCheckInput): SafetyCheckResult {
  const blocks: string[] = [];
  const warnings: string[] = [];

  if (input.cmd.intent !== 'DRAFT_RECEIPT' && input.cmd.intent !== 'DRAFT_PAYMENT') {
    return { ok: true, blocks, warnings };
  }

  const amount = typeof input.cmd.slots.amount?.value === 'number' ? input.cmd.slots.amount.value : null;
  const limit = input.amountLimitPaise ?? DEFAULT_LIMIT_PAISE;

  if (amount !== null && Math.abs(amount) > limit) {
    if (input.typedAmountConfirmation === null || input.typedAmountConfirmation === undefined) {
      blocks.push(`Amount is above ₹${(limit / 100).toLocaleString('en-IN')}; please type the amount to confirm.`);
    } else if (input.typedAmountConfirmation !== amount) {
      blocks.push('Typed amount does not match the spoken amount.');
    }
  }

  if (amount !== null && (input.cmd.slots.amount?.confidence ?? 1) < 0.75) {
    if (input.typedAmountConfirmation === null || input.typedAmountConfirmation === undefined) {
      blocks.push('Amount has a low confidence; please type it to confirm.');
    } else if (input.typedAmountConfirmation !== amount) {
      blocks.push('Typed amount does not match the spoken amount.');
    }
  }

  const party = typeof input.cmd.slots.party?.value === 'string' ? input.cmd.slots.party.value : null;
  for (const r of input.recentCommands) {
    if (input.nowMs - r.at > DUPLICATE_WINDOW_MS) continue;
    if (r.intent === input.cmd.intent && r.party === party && r.amount === amount) {
      warnings.push('Looks like a duplicate of a very recent command.');
      break;
    }
  }

  return { ok: blocks.length === 0, blocks, warnings };
}

export function isForbiddenVoiceAction(intent: string): boolean {
  const forbidden = ['EDIT_VOUCHER', 'DELETE_VOUCHER', 'CANCEL_VOUCHER', 'POST_VOUCHER'];
  return forbidden.includes(intent);
}

export const VOICE_NEVER_STORES_AUDIO = true;
