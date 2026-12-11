/**
 * LekhaPro: Phase P11 — Entry Chat Dialog Manager (Offline, Rule-Based, Zero LLM)
 * Handles:
 *  - Receipt, Payment, Contra, Sales, Purchase, Credit/Debit Note slot-filling
 *  - Journal by words ("journal: rent 10000 debit, cash credit") with strict Dr == Cr check
 *  - Queries (cash/bank balance, party outstanding, stock, GST payable, sales this month)
 *  - Navigation ("open day book", "open trial balance", "open gst", "open p&l")
 *  - Edit-last ("change amount to 5200") & Cancel-last
 * Nothing posts by itself (Rule R2): always produces a draft ConfirmCard for human confirmation.
 */

import { buildCommand } from '../intents/command';

export interface ChatDraftLine {
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
}

export interface ChatVoucherDraft {
  voucherType: 'Receipt' | 'Payment' | 'Journal' | 'Contra' | 'Sales' | 'Purchase' | 'Credit Note' | 'Debit Note';
  date: string;
  partyName?: string;
  mode?: 'cash' | 'bank';
  amountPaise: number;
  narration: string;
  lines: ChatDraftLine[];
}

export interface DialogState {
  pendingDraft: Partial<ChatVoucherDraft> | null;
  awaitingSlot: 'party' | 'amount' | 'mode' | null;
  lastPostedVoucherId?: string | null;
}

export interface DialogTurnResult {
  reply: string;
  state: DialogState;
  readyDraft?: ChatVoucherDraft;
  navigateView?: string;
  queryIntent?: { kind: string; target?: string };
}

export const INITIAL_DIALOG_STATE: DialogState = {
  pendingDraft: null,
  awaitingSlot: null,
  lastPostedVoucherId: null
};

const NAV_PATTERNS: Array<{ re: RegExp; view: string; label: string }> = [
  { re: /\b(open|show|go to)\s+day\s*book\b/i, view: 'daybook', label: 'Day Book' },
  { re: /\b(open|show|go to)\s+trial\s*balance\b/i, view: 'trialBalance', label: 'Trial Balance' },
  { re: /\b(open|show|go to)\s+(p&l|pnl|profit\s*(and|&)\s*loss)\b/i, view: 'pnl', label: 'Profit & Loss' },
  { re: /\b(open|show|go to)\s+balance\s*sheet\b/i, view: 'balanceSheet', label: 'Balance Sheet' },
  { re: /\b(open|show|go to)\s+gst\b/i, view: 'gstHub', label: 'GST Returns' },
  { re: /\b(open|show|go to)\s+stock\b/i, view: 'stockSummary', label: 'Stock Summary' },
  { re: /\b(open|show|go to)\s+proposed\b/i, view: 'proposedEntries', label: 'Proposed Entries' }
];

function parseRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[,₹\s]/g, '');
  const m = /(\d+(?:\.\d{1,2})?)/.exec(cleaned);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  return Math.round(val * 100);
}

/**
 * Parses "journal: rent 10000 debit, cash credit" or "journal: rent 10000 dr, bank 10000 cr".
 * If the second leg omits an amount when there are 2 legs, it mirrors the first leg.
 */
export function parseJournalByWords(text: string, today: string): { draft?: ChatVoucherDraft; error?: string } | null {
  if (!/^\s*journal\b/i.test(text)) return null;
  const body = text.replace(/^\s*journal\s*[:\-]?\s*/i, '').trim();
  if (!body) {
    return { error: 'Tell me the debit and credit lines, e.g. "journal: rent 10000 debit, cash credit".' };
  }

  const parts = body.split(/,|\band\b/i).map((s) => s.trim()).filter(Boolean);
  const rawLines: Array<{ ledgerName: string; type: 'Dr' | 'Cr'; amountPaise: number | null }> = [];

  for (const part of parts) {
    const sideMatch = /\b(debit|dr|credit|cr)\b/i.exec(part);
    if (!sideMatch) continue;
    const type: 'Dr' | 'Cr' = /^d/i.test(sideMatch[1]) ? 'Dr' : 'Cr';
    const amtMatch = /\b(\d[\d,]*(?:\.\d{1,2})?)\b/.exec(part);
    const amountPaise = amtMatch ? parseRupeesToPaise(amtMatch[1]) : null;
    const ledgerName = part
      .replace(/\b(debit|dr|credit|cr)\b/gi, '')
      .replace(/\b\d[\d,]*(?:\.\d{1,2})?\b/g, '')
      .replace(/[₹:]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (ledgerName) rawLines.push({ ledgerName, type, amountPaise });
  }

  if (rawLines.length < 2) {
    return { error: 'A journal needs at least one Debit and one Credit line (e.g. "journal: rent 10000 debit, cash credit").' };
  }

  // Convenience for 2-line journal where one side omits the amount
  if (rawLines.length === 2) {
    if (rawLines[0].amountPaise && !rawLines[1].amountPaise) rawLines[1].amountPaise = rawLines[0].amountPaise;
    if (rawLines[1].amountPaise && !rawLines[0].amountPaise) rawLines[0].amountPaise = rawLines[1].amountPaise;
  }

  const lines: ChatDraftLine[] = [];
  let dr = 0;
  let cr = 0;
  for (const rl of rawLines) {
    if (!rl.amountPaise || rl.amountPaise <= 0) {
      return { error: `Missing amount for "${rl.ledgerName}".` };
    }
    lines.push({ ledgerName: rl.ledgerName, type: rl.type, amountPaise: rl.amountPaise });
    if (rl.type === 'Dr') dr += rl.amountPaise;
    else cr += rl.amountPaise;
  }

  if (dr !== cr) {
    return {
      error: `Journal is not balanced: Debit ₹${(dr / 100).toFixed(2)} != Credit ₹${(cr / 100).toFixed(2)}. Please adjust the amounts.`
    };
  }

  return {
    draft: {
      voucherType: 'Journal',
      date: today,
      amountPaise: dr,
      narration: `Journal via Entry Chat: ${body}`,
      lines
    }
  };
}

function buildVoucherLines(draft: Partial<ChatVoucherDraft>): ChatDraftLine[] {
  const amt = draft.amountPaise || 0;
  const party = draft.partyName || 'Party';
  const modeLedger = draft.mode === 'bank' ? 'Bank Account' : 'Cash';
  if (draft.voucherType === 'Receipt') {
    return [
      { ledgerName: modeLedger, type: 'Dr', amountPaise: amt },
      { ledgerName: party, type: 'Cr', amountPaise: amt }
    ];
  }
  if (draft.voucherType === 'Payment') {
    return [
      { ledgerName: party, type: 'Dr', amountPaise: amt },
      { ledgerName: modeLedger, type: 'Cr', amountPaise: amt }
    ];
  }
  return draft.lines || [];
}

function finalizeOrAsk(draft: Partial<ChatVoucherDraft>, today: string): DialogTurnResult {
  if (!draft.partyName) {
    return {
      reply: 'Which party or ledger is this for?',
      state: { pendingDraft: draft, awaitingSlot: 'party' }
    };
  }
  if (!draft.amountPaise || draft.amountPaise <= 0) {
    return {
      reply: `How much (in ₹) for ${draft.partyName}?`,
      state: { pendingDraft: draft, awaitingSlot: 'amount' }
    };
  }
  const mode = draft.mode || 'cash';
  const readyDraft: ChatVoucherDraft = {
    voucherType: draft.voucherType || 'Receipt',
    date: draft.date || today,
    partyName: draft.partyName,
    mode,
    amountPaise: draft.amountPaise,
    narration: draft.narration || `${draft.voucherType || 'Receipt'} — ${draft.partyName} (${mode})`,
    lines: buildVoucherLines({ ...draft, mode })
  };
  return {
    reply: `Prepared ${readyDraft.voucherType} draft for ${readyDraft.partyName} of ₹${(readyDraft.amountPaise / 100).toFixed(2)} (${mode}). Review the Dr/Cr card below and press Confirm to post.`,
    state: { pendingDraft: readyDraft, awaitingSlot: null },
    readyDraft
  };
}

export function processChatTurn(
  rawInput: string,
  state: DialogState,
  today: string
): DialogTurnResult {
  const text = (rawInput || '').trim();
  if (!text) {
    return { reply: 'Type or speak a command, e.g. "received 5000 from Sanjay in cash".', state };
  }

  // 1. Cancel active draft
  if (/^(cancel|stop|clear|discard)$/i.test(text)) {
    return {
      reply: 'Cleared the current draft. What would you like to do next?',
      state: INITIAL_DIALOG_STATE
    };
  }

  // 2. Edit-last amount ("change amount to 5200")
  const editAmt = /^change\s+amount\s+to\s+(.+)$/i.exec(text);
  if (editAmt && state.pendingDraft) {
    const paise = parseRupeesToPaise(editAmt[1]);
    if (!paise) return { reply: 'Could not read that amount. Try "change amount to 5200".', state };
    const updated = { ...state.pendingDraft, amountPaise: paise };
    return finalizeOrAsk(updated, today);
  }

  // 3. Navigation intents
  for (const nav of NAV_PATTERNS) {
    if (nav.re.test(text)) {
      return {
        reply: `Opening ${nav.label}…`,
        state,
        navigateView: nav.view
      };
    }
  }

  // 4. Slot-filling continuation
  if (state.pendingDraft && state.awaitingSlot) {
    const next = { ...state.pendingDraft };
    if (state.awaitingSlot === 'party') {
      next.partyName = text;
    } else if (state.awaitingSlot === 'amount') {
      const paise = parseRupeesToPaise(text);
      if (!paise) return { reply: 'Please enter a valid positive amount in ₹.', state };
      next.amountPaise = paise;
    } else if (state.awaitingSlot === 'mode') {
      next.mode = /bank|upi|neft|rtgs|cheque/i.test(text) ? 'bank' : 'cash';
    }
    return finalizeOrAsk(next, today);
  }

  // 5. Journal by words
  const journalRes = parseJournalByWords(text, today);
  if (journalRes) {
    if (journalRes.error) return { reply: journalRes.error, state };
    const d = journalRes.draft!;
    return {
      reply: `Prepared balanced Journal draft of ₹${(d.amountPaise / 100).toFixed(2)}. Review Dr/Cr below and press Confirm to post.`,
      state: { pendingDraft: d, awaitingSlot: null },
      readyDraft: d
    };
  }

  // 6. Existing voice-engine grammar & slot extraction (En/Hi/Kn/Hinglish)
  const parsed = buildCommand(text, { today });
  if (parsed.intent === 'DRAFT_RECEIPT' || parsed.intent === 'DRAFT_PAYMENT') {
    const vType = parsed.intent === 'DRAFT_RECEIPT' ? 'Receipt' : 'Payment';
    const rawAmt = parsed.slots.amount?.value;
    const amountPaise = typeof rawAmt === 'number' ? Math.round(rawAmt) : undefined;
    const rawMode = String(parsed.slots.mode?.value || '').toLowerCase();
    const mode: 'cash' | 'bank' = /bank|upi|cheque|neft/i.test(rawMode) ? 'bank' : 'cash';
    const partyName = parsed.slots.party?.value ? String(parsed.slots.party.value) : undefined;
    const date = parsed.slots.date?.value ? String(parsed.slots.date.value) : today;
    return finalizeOrAsk({ voucherType: vType, partyName, amountPaise, mode, date }, today);
  }

  if (parsed.intent.startsWith('QUERY_')) {
    return {
      reply: `Checking ${parsed.intent.replace('QUERY_', '').toLowerCase()}…`,
      state,
      queryIntent: {
        kind: parsed.intent,
        target: parsed.slots.party?.value ? String(parsed.slots.party.value) : parsed.slots.item?.value ? String(parsed.slots.item.value) : undefined
      }
    };
  }

  return {
    reply: 'I did not quite catch that. Try "received 5000 from Sanjay in cash", "journal: rent 10000 debit, cash credit", or "open day book".',
    state
  };
}
