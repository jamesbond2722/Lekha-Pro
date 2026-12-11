/**
 * LekhaPro: Conversational Voice Assistant & Step-by-Step Guided Voucher Flow (VO2)
 * Adds greetings, help, screen navigation, Journal/Sales/Purchase/Contra draft intents,
 * question-by-question slot filling (draft only, user confirms), and company-aware
 * "did you mean..." suggestions from real company ledgers & stock items.
 * Rule: Strictly < 300 lines. All money in integer paise.
 */

import { parseIndianSpokenAmount } from '../numberWords/indianSpeech';

export type ExtendedVoiceIntent =
  | 'GREETING'
  | 'HELP'
  | 'NAVIGATE'
  | 'DRAFT_JOURNAL'
  | 'DRAFT_SALES'
  | 'DRAFT_PURCHASE'
  | 'DRAFT_CONTRA'
  | 'DRAFT_RECEIPT'
  | 'DRAFT_PAYMENT';

export interface GuidedDraftSession {
  voucherType: 'Journal' | 'Sales' | 'Purchase' | 'Contra' | 'Receipt' | 'Payment';
  debitLedgerName: string | null;
  creditLedgerName: string | null;
  partyLedgerName: string | null;
  amountPaise: number | null;
  narration: string | null;
  awaitingSlot: 'debitLedger' | 'creditLedger' | 'partyLedger' | 'amount' | 'confirm';
}

export interface GuidedVoiceTurnResult {
  handled: boolean;
  intent?: ExtendedVoiceIntent;
  replyText: string;
  navigateToView?: string;
  session: GuidedDraftSession | null;
  readyDraft?: {
    voucherType: GuidedDraftSession['voucherType'];
    debitLedgerName: string;
    creditLedgerName: string;
    amountPaise: number;
    narration: string;
  };
  suggestions: string[];
}

const NAVIGATION_TARGETS: Array<{ keywords: string[]; view: string; label: string }> = [
  { keywords: ['day book', 'daybook'], view: 'daybook', label: 'Day Book' },
  { keywords: ['trial balance'], view: 'trial_balance', label: 'Trial Balance' },
  { keywords: ['balance sheet'], view: 'balance_sheet', label: 'Balance Sheet' },
  { keywords: ['profit and loss', 'profit & loss', 'p&l', 'pnl'], view: 'pnl', label: 'Profit & Loss' },
  { keywords: ['gst', 'gstr', 'gst hub'], view: 'gst_hub', label: 'GST Hub' },
  { keywords: ['scan bill', 'scan invoice', 'chatbot'], view: 'scan_bill', label: 'Scan Bill' },
  { keywords: ['fixed asset', 'depreciation'], view: 'fixed_assets', label: 'Fixed Assets & Depreciation' },
  { keywords: ['year end', 'closing'], view: 'year_end_closing', label: 'Year-End Closing' }
];

export function suggestCompanyMatches(query: string, candidates: string[], limit = 3): string[] {
  const q = query.trim().toLowerCase();
  if (!q || candidates.length === 0) return [];
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  const scored = candidates
    .map((name) => {
      const lower = name.toLowerCase();
      let score = 0;
      if (lower === q) score += 100;
      else if (lower.startsWith(q)) score += 60;
      else if (lower.includes(q)) score += 40;
      for (const tok of tokens) {
        if (lower.includes(tok)) score += 15;
      }
      return { name, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.name);
}

function nextPromptForSession(s: GuidedDraftSession): string {
  if (s.voucherType === 'Journal') {
    if (!s.debitLedgerName) {
      s.awaitingSlot = 'debitLedger';
      return 'Sure — let us prepare a draft Journal entry. Which ledger should I Debit?';
    }
    if (!s.creditLedgerName) {
      s.awaitingSlot = 'creditLedger';
      return `Got it, Debit ${s.debitLedgerName}. Which ledger should I Credit?`;
    }
  } else if (s.voucherType === 'Contra') {
    if (!s.creditLedgerName) {
      s.awaitingSlot = 'creditLedger';
      return 'Preparing a draft Contra entry. From which Cash or Bank account is the money moving?';
    }
    if (!s.debitLedgerName) {
      s.awaitingSlot = 'debitLedger';
      return `From ${s.creditLedgerName}. Which Cash or Bank account is receiving it?`;
    }
  } else {
    if (!s.partyLedgerName) {
      s.awaitingSlot = 'partyLedger';
      return `Preparing a draft ${s.voucherType} voucher. Which customer or supplier is this for?`;
    }
  }

  if (!s.amountPaise || s.amountPaise <= 0) {
    s.awaitingSlot = 'amount';
    return 'What is the amount in rupees?';
  }

  s.awaitingSlot = 'confirm';
  const rupeesText = `₹${(s.amountPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  if (s.voucherType === 'Journal' || s.voucherType === 'Contra') {
    return `Draft ${s.voucherType}: Debit ${s.debitLedgerName}, Credit ${s.creditLedgerName} for ${rupeesText}. Say "Confirm" to open the draft voucher or "Cancel" to discard.`;
  }
  return `Draft ${s.voucherType} for ${s.partyLedgerName} of ${rupeesText}. Say "Confirm" to open the draft voucher or "Cancel" to discard.`;
}

export function processGuidedVoiceTurn(params: {
  utterance: string;
  activeSession: GuidedDraftSession | null;
  companyLedgerNames: string[];
  companyItemNames?: string[];
}): GuidedVoiceTurnResult {
  const { utterance, activeSession, companyLedgerNames, companyItemNames = [] } = params;
  const text = (utterance || '').trim();
  const lower = text.toLowerCase();
  const samplePool = [...companyLedgerNames, ...companyItemNames].slice(0, 4);

  if (!text) {
    return {
      handled: true,
      replyText: 'I did not hear anything. Try saying "Pass a journal entry" or "Open Day Book".',
      session: activeSession,
      suggestions: samplePool
    };
  }

  if (/^(cancel|stop|never mind|exit|bandh|ruko)/i.test(lower)) {
    return {
      handled: true,
      replyText: 'Cancelled. No draft was saved.',
      session: null,
      suggestions: []
    };
  }

  // Continue an in-progress guided draft conversation
  if (activeSession) {
    const next: GuidedDraftSession = { ...activeSession };

    if (next.awaitingSlot === 'confirm') {
      if (/^(yes|confirm|ok|okay|haan|ha|open)/i.test(lower)) {
        const drName = next.debitLedgerName || next.partyLedgerName || 'Party';
        const crName = next.creditLedgerName || 'Sales';
        return {
          handled: true,
          replyText: `Opening your draft ${next.voucherType} voucher for review.`,
          session: null,
          readyDraft: {
            voucherType: next.voucherType,
            debitLedgerName: drName,
            creditLedgerName: crName,
            amountPaise: next.amountPaise || 0,
            narration: next.narration || `Voice draft ${next.voucherType}`
          },
          suggestions: []
        };
      }
    }

    if (next.awaitingSlot === 'amount') {
      const parsedAmt = parseIndianSpokenAmount(text);
      if (parsedAmt.paise && parsedAmt.paise > 0) {
        next.amountPaise = parsedAmt.paise;
        return { handled: true, replyText: nextPromptForSession(next), session: next, suggestions: [] };
      }
      return {
        handled: true,
        replyText: 'Please tell me the amount in rupees, for example "5,000" or "25 thousand".',
        session: next,
        suggestions: []
      };
    }

    // Slot expects a ledger or party name -> match against real company ledgers
    const matches = suggestCompanyMatches(text, companyLedgerNames, 3);
    const chosenLedger = matches[0] || text;
    if (next.awaitingSlot === 'debitLedger') next.debitLedgerName = chosenLedger;
    else if (next.awaitingSlot === 'creditLedger') next.creditLedgerName = chosenLedger;
    else if (next.awaitingSlot === 'partyLedger') next.partyLedgerName = chosenLedger;

    const didYouMean =
      matches.length > 1 && matches[0].toLowerCase() !== lower
        ? ` (Did you mean ${matches.join(' or ')}?)`
        : '';

    return {
      handled: true,
      replyText: `${nextPromptForSession(next)}${didYouMean}`,
      session: next,
      suggestions: matches
    };
  }

  // 1. Greetings (English, Hindi, Kannada)
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|namaste|namaskara)/i.test(lower)) {
    return {
      handled: true,
      intent: 'GREETING',
      replyText: 'Hello! I can check balances, open reports, or guide you step-by-step to draft a Journal, Sales, Purchase, Receipt, Payment, or Contra voucher.',
      session: null,
      suggestions: ['Pass a journal entry', 'Open Day Book', 'Cash balance']
    };
  }

  // 2. Help / What can you do
  if (/(help|what can you do|guide me|commands|sahayata|sahaya)/i.test(lower)) {
    return {
      handled: true,
      intent: 'HELP',
      replyText: 'You can say: "I want to pass a journal entry", "Create a sales invoice", "Open Trial Balance", or ask "What is our cash balance?".',
      session: null,
      suggestions: samplePool
    };
  }

  // 3. Screen Navigation
  if (/^(open|go to|show|take me to)/i.test(lower)) {
    for (const target of NAVIGATION_TARGETS) {
      if (target.keywords.some((kw) => lower.includes(kw))) {
        return {
          handled: true,
          intent: 'NAVIGATE',
          navigateToView: target.view,
          replyText: `Opening ${target.label}.`,
          session: null,
          suggestions: []
        };
      }
    }
  }

  // 4. Start a Guided Voucher Draft (Journal, Sales, Purchase, Contra)
  const voucherTriggers: Array<{ regex: RegExp; intent: ExtendedVoiceIntent; type: GuidedDraftSession['voucherType'] }> = [
    { regex: /(journal|adjustment|depreciation entry)/i, intent: 'DRAFT_JOURNAL', type: 'Journal' },
    { regex: /(sales|sale invoice|tax invoice)/i, intent: 'DRAFT_SALES', type: 'Sales' },
    { regex: /(purchase|purchase bill|inward)/i, intent: 'DRAFT_PURCHASE', type: 'Purchase' },
    { regex: /(contra|cash deposit|cash withdrawal|bank transfer)/i, intent: 'DRAFT_CONTRA', type: 'Contra' }
  ];

  for (const trig of voucherTriggers) {
    if (trig.regex.test(lower)) {
      const parsedAmt = parseIndianSpokenAmount(text);
      const session: GuidedDraftSession = {
        voucherType: trig.type,
        debitLedgerName: null,
        creditLedgerName: null,
        partyLedgerName: null,
        amountPaise: parsedAmt.paise && parsedAmt.paise > 0 ? parsedAmt.paise : null,
        narration: null,
        awaitingSlot: trig.type === 'Journal' ? 'debitLedger' : trig.type === 'Contra' ? 'creditLedger' : 'partyLedger'
      };
      return {
        handled: true,
        intent: trig.intent,
        replyText: nextPromptForSession(session),
        session,
        suggestions: companyLedgerNames.slice(0, 4)
      };
    }
  }

  return {
    handled: false,
    replyText: '',
    session: null,
    suggestions: samplePool
  };
}
