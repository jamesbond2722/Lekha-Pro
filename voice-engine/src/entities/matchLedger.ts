import type { LedgerRef, Issue } from '../../../scan-engine/src/core/types';
import { phoneticSimilarity, phoneticKey } from './phonetic';
import { tokenSetRatio } from '../../../scan-engine/src/core/fuzzy';
import { normalizeCompanyName } from '../../../scan-engine/src/core/text';

export interface LedgerCandidate {
  ledgerId: string;
  ledgerName: string;
  score: number;
  reason: 'exact' | 'alias' | 'phonetic' | 'fuzzy';
  group: string;
}

export interface MatchSpokenPartyResult {
  best: LedgerCandidate | null;
  candidates: LedgerCandidate[];
  needsChoice: boolean;
  issues: Issue[];
}

const RESERVED_GROUPS = ['cash-in-hand', 'bank accounts', 'bank od a/c', 'profit & loss'];

export interface MatchOptions {
  groupFilter?: string[];
  recentLedgerIds?: string[];
}

export function stripIndianHonorifics(name: string): string {
  return name
    .replace(/\b(?:mr|mrs|ms|dr|shri|sri|shree|sree|smt|bhai|bhaiya|ji|sir|madam|garu|anna|appa)\b\.?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchSpokenParty(text: string, ledgers: LedgerRef[], opts: MatchOptions = {}): MatchSpokenPartyResult {
  const issues: Issue[] = [];
  const cleaned = stripIndianHonorifics(text).toLowerCase();
  if (!cleaned) {
    return {
      best: null,
      candidates: [],
      needsChoice: false,
      issues: [{ code: 'EMPTY_NAME', severity: 'warn', message: 'Empty party name.' }],
    };
  }

  const filtered = ledgers.filter((l) => {
    const g = l.groupName.toLowerCase();
    if (RESERVED_GROUPS.includes(g)) return false;
    if (opts.groupFilter && opts.groupFilter.length > 0 && !opts.groupFilter.some((x) => x.toLowerCase() === g)) return false;
    return true;
  });

  const norm = normalizeCompanyName(cleaned);
  const cands: LedgerCandidate[] = [];

  for (const l of filtered) {
    const lStripped = stripIndianHonorifics(l.name);
    const lNorm = normalizeCompanyName(lStripped);
    if (lNorm === norm) {
      cands.push({ ledgerId: l.id, ledgerName: l.name, score: 100, reason: 'exact', group: l.groupName });
      continue;
    }
    const aliases = l.aliases ?? [];
    if (aliases.some((a) => normalizeCompanyName(stripIndianHonorifics(a)) === norm)) {
      cands.push({ ledgerId: l.id, ledgerName: l.name, score: 95, reason: 'alias', group: l.groupName });
      continue;
    }
    const ph = phoneticSimilarity(cleaned, lStripped);
    if (ph >= 85) {
      cands.push({ ledgerId: l.id, ledgerName: l.name, score: ph, reason: 'phonetic', group: l.groupName });
      continue;
    }
    const ts = tokenSetRatio(norm, lNorm);
    if (ts >= 60) {
      cands.push({ ledgerId: l.id, ledgerName: l.name, score: Math.min(85, ts), reason: 'fuzzy', group: l.groupName });
    }
  }

  if (opts.recentLedgerIds && opts.recentLedgerIds.length) {
    for (const c of cands) {
      if (opts.recentLedgerIds.includes(c.ledgerId)) c.score += 3;
    }
  }

  cands.sort((a, b) => b.score - a.score);
  const top = cands[0] ?? null;
  const second = cands[1];
  const needsChoice = !top || (second !== undefined && top.score - second.score <= 8);
  const outCands = top?.reason === 'exact' && !needsChoice ? [top] : cands.slice(0, 3);
  const belowMin = !top || top.score < 55;

  if (belowMin) {
    issues.push({
      code: 'PARTY_NOT_FOUND',
      severity: 'warn',
      message: `No ledger matches "${text}". Ask the person to pick or create one.`,
    });
    return { best: null, candidates: [], needsChoice: false, issues };
  }

  if (needsChoice) {
    issues.push({
      code: 'PARTY_AMBIGUOUS',
      severity: 'warn',
      message: `Multiple candidates close: ${cands.slice(0, 3).map((c) => c.ledgerName).join(' / ')}`,
    });
  }

  return { best: top, candidates: outCands, needsChoice, issues };
}

export function explainPhonetic(realName: string): { first: string; second: string } {
  return phoneticKey(realName);
}
