import { decideIntent } from './grammar';
import { normalizeDevanagariToRoman } from './devanagari';
import { extractSlots, type ExtractedSlots, type Slot } from './slots';
import { HELP_LIST, type IntentName } from './phrases';

export interface ParsedCommand {
  intent: IntentName;
  slots: ExtractedSlots;
  original: string;
  status: 'complete' | 'incomplete' | 'unknown' | 'control';
  missing: string[];
  warnings: string[];
  language: 'en' | 'hi' | 'kn' | 'mixed';
  confidence: number;
}

export interface CommandContext {
  today: string;
  defaultLanguage?: 'en' | 'hi' | 'kn' | 'mixed';
}

export function buildCommand(text: string, ctx: CommandContext): ParsedCommand {
  const normalizedText = normalizeDevanagariToRoman(text);
  const decision = decideIntent(normalizedText);
  const slots = extractSlots(normalizedText, ctx.today);

  if (decision.isUnknown) {
    return {
      intent: 'UNKNOWN',
      slots,
      original: text,
      status: 'unknown',
      missing: [],
      warnings: ['Not sure what you meant.', ...HELP_LIST],
      language: decision.language,
      confidence: decision.score,
    };
  }

  if (decision.intent === 'CANCEL' || decision.intent === 'CONFIRM_WORDS' || decision.intent === 'CORRECTION') {
    return {
      intent: decision.intent,
      slots,
      original: text,
      status: 'control',
      missing: [],
      warnings: [],
      language: decision.language,
      confidence: decision.score,
    };
  }

  const warnings: string[] = [];
  if (slots.leftover.length) {
    warnings.push('Some words were not understood: ' + slots.leftover.join(' '));
  }

  const missing: string[] = [];
  if (decision.intent === 'DRAFT_RECEIPT' || decision.intent === 'DRAFT_PAYMENT') {
    if (!slots.party?.value) missing.push('party');
    if (slots.amount?.value === null || slots.amount?.value === undefined) missing.push('amount');
    if (!slots.mode?.value) {
      warnings.push('Mode is not set; please choose cash or bank.');
    }
    if (!slots.date?.value) warnings.push('Date is defaulting to today.');

    if (decision.intent === 'DRAFT_RECEIPT' && slots.party?.value) {
      const partyNorm = String(slots.party.value).toLowerCase();
      if (/creditor/.test(partyNorm)) warnings.push('Party looks like a creditor; is this a refund?');
    }
    if (decision.intent === 'DRAFT_PAYMENT' && slots.party?.value) {
      const partyNorm = String(slots.party.value).toLowerCase();
      if (/debtor/.test(partyNorm)) warnings.push('Party looks like a debtor; is this a refund?');
    }
  } else if (decision.intent.startsWith('QUERY_')) {
    if (decision.intent === 'QUERY_BALANCE' && !slots.party?.value) {
      missing.push('party');
    }
    if (decision.intent === 'QUERY_STOCK' && !slots.item?.value) {
      missing.push('item');
    }
  }

  const status: ParsedCommand['status'] = missing.length ? 'incomplete' : 'complete';

  return {
    intent: decision.intent,
    slots,
    original: text,
    status,
    missing,
    warnings,
    language: decision.language,
    confidence: decision.score,
  };
}

export function makeDefaultDateSlot(today: string): Slot {
  return { value: today, confidence: 0.6, raw: '(default today)' };
}
