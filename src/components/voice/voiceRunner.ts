import type { LedgerRef } from '../../../scan-engine/src/core/types';
import type { ParsedCommand } from '../../../voice-engine/src/intents/command';
import type { LedgerCandidate, MatchSpokenPartyResult } from '../../../voice-engine/src/entities/matchLedger';
import type { ConfirmCard } from '../../../voice-engine/src/confirmCard/confirmCard';
import type { VoiceQueryParams, VoiceQueryReply } from '../../services/scanAndVoiceService';
import { formatPaise } from '../../shared/money';
import { buildAnswerParts, friendlyError, partyNotFoundMessage, suggestLedgerNames } from './voiceHelpers';

export interface RunnerDeps {
  today: string;
  refs: LedgerRef[];
  parse: (text: string) => ParsedCommand;
  matchParty: (partyText: string, refs: LedgerRef[]) => MatchSpokenPartyResult;
  buildCard: (cmd: ParsedCommand, match: MatchSpokenPartyResult, today: string) => ConfirmCard;
  runQuery: (p: VoiceQueryParams) => Promise<VoiceQueryReply>;
  chosenParty?: LedgerCandidate | null;
}

export type VoiceOutcome =
  | { kind: 'answer'; title: string; amountText: string; fullText: string; rows?: Array<{ name: string; amountText: string }> }
  | { kind: 'choose_party'; cmd: ParsedCommand; typedParty: string; candidates: LedgerCandidate[] }
  | { kind: 'confirm'; cmd: ParsedCommand; match: MatchSpokenPartyResult; card: ConfirmCard }
  | { kind: 'error'; message: string; hints: string[] };

export const EXAMPLE_HINT = 'Try: "what is the cash balance" or "received 5000 from Sample Customer A in cash today".';

const GLOBAL_QUERIES: Record<string, { label: string; withSide: boolean }> = {
  QUERY_CASH_BALANCE: { label: 'Cash balance', withSide: true },
  QUERY_BANK_BALANCE: { label: 'Bank balance', withSide: true },
  QUERY_SALES: { label: 'Total sales', withSide: false },
  QUERY_PURCHASES: { label: 'Total purchases', withSide: false },
  QUERY_TOP_DEBTORS: { label: 'Customers owing', withSide: false },
  QUERY_TOP_CREDITORS: { label: 'Suppliers due', withSide: false },
  QUERY_OUTSTANDING: { label: 'Total outstanding', withSide: false },
  QUERY_GST_PAYABLE: { label: 'GST payable', withSide: false },
};

const fail = (message: string, hints: string[] = []): VoiceOutcome => ({ kind: 'error', message, hints });

function partyTextOf(cmd: ParsedCommand): string {
  const v = cmd.slots.party?.value;
  return typeof v === 'string' ? v.trim() : '';
}

export async function runVoiceCommand(raw: string, deps: RunnerDeps): Promise<VoiceOutcome | { kind: 'cleared' }> {
  const text = raw.trim();
  if (!text) return fail('Please type or speak a command first.', [EXAMPLE_HINT]);

  let cmd: ParsedCommand;
  try {
    cmd = deps.parse(text);
  } catch (e) {
    return fail(friendlyError(e));
  }

  if (cmd.status === 'unknown') {
    return fail(`I did not understand "${text}".`, cmd.warnings.length ? cmd.warnings.slice(1) : [EXAMPLE_HINT]);
  }
  if (cmd.intent === 'CANCEL') return { kind: 'cleared' };
  if (cmd.status === 'control') {
    return fail('There is nothing waiting for a reply. Please give a full command.', [EXAMPLE_HINT]);
  }

  const isQuery = cmd.intent.startsWith('QUERY_');
  const isDraft = cmd.intent === 'DRAFT_RECEIPT' || cmd.intent === 'DRAFT_PAYMENT';
  if (!isQuery && !isDraft) {
    return fail('This assistant answers business questions and prepares Receipt or Payment drafts only.', [EXAMPLE_HINT]);
  }

  if (isDraft && cmd.missing.length) {
    return fail(`I need the ${cmd.missing.join(' and the ')} to prepare this draft.`, [
      'Example: received 5000 from Sample Customer A in cash today',
    ]);
  }

  if (cmd.intent === 'QUERY_STOCK') {
    const itemQuery = String(cmd.slots.item?.value || '').trim();
    if (!itemQuery) return fail('Tell me which stock item you want to check.', ['Example: stock of PVC Pipe']);
    try {
      const res = await deps.runQuery({ intent: 'QUERY_STOCK', itemQuery, asOfDate: deps.today });
      const amountText = res.unitText || String(res.amountPaise / 1000);
      return {
        kind: 'answer',
        title: `${res.label} as on ${deps.today}`,
        amountText,
        fullText: `${res.label}: ${amountText}`,
      };
    } catch (e) {
      return fail(friendlyError(e));
    }
  }

  const globalQ = GLOBAL_QUERIES[cmd.intent];
  const partyText = partyTextOf(cmd);
  if (isQuery && !globalQ && !partyText && !deps.chosenParty) {
    return fail('Tell me which ledger you mean.', ['Example: how much does Sample Customer A owe']);
  }

  let match: MatchSpokenPartyResult;
  if (deps.chosenParty) {
    match = { best: deps.chosenParty, candidates: [deps.chosenParty], needsChoice: false, issues: [] };
  } else {
    try {
      match = partyText || !globalQ
        ? deps.matchParty(partyText, deps.refs)
        : { best: null, candidates: [], needsChoice: false, issues: [] };
    } catch (e) {
      return fail(friendlyError(e));
    }
  }

  if ((partyText && !globalQ) || isDraft) {
    if (!match.best) {
      return fail(partyNotFoundMessage(partyText, suggestLedgerNames(partyText, deps.refs)));
    }
    if (match.needsChoice && match.candidates.length > 1) {
      return { kind: 'choose_party', cmd, typedParty: partyText, candidates: match.candidates };
    }
  }

  if (isQuery) {
    try {
      const res = await deps.runQuery({
        intent: cmd.intent,
        partyLedgerId: globalQ ? undefined : match.best?.ledgerId,
        period: typeof cmd.slots.period?.value === 'string' ? cmd.slots.period.value : undefined,
        count: typeof cmd.slots.count?.value === 'number' ? cmd.slots.count.value : undefined,
        asOfDate: deps.today,
      });
      const label = globalQ ? (res.label || globalQ.label) : `${res.label} balance`;
      const parts = buildAnswerParts(label, deps.today, res.amountPaise, globalQ ? globalQ.withSide : true);
      const formattedRows = res.rows?.map((r) => ({ name: r.name, amountText: formatPaise(r.paise) }));
      return { kind: 'answer', ...parts, rows: formattedRows };
    } catch (e) {
      return fail(friendlyError(e));
    }
  }

  try {
    return { kind: 'confirm', cmd, match, card: deps.buildCard(cmd, match, deps.today) };
  } catch (e) {
    return fail(friendlyError(e));
  }
}
