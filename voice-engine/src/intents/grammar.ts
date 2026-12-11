import { PATTERNS, type IntentName, type PhrasePattern } from './phrases';

export interface IntentScore {
  intent: IntentName;
  score: number;
  language: 'en' | 'hi' | 'kn' | 'mixed';
}

export function scoreIntents(text: string): IntentScore[] {
  const lower = text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!lower) return [];
  const hasDraftVerb = /\b(received|got|receipt|paid|payment|mila|mile|mili|aaya|aaye|liya|liye|diya|diye|di|bhara|bhare|banditu|bandide|kottide|kottitu)\b/.test(lower);
  const byIntent = new Map<IntentName, IntentScore>();
  for (const p of PATTERNS) {
    let s = scorePattern(p, lower);
    if (s <= 0) continue;
    if (hasDraftVerb && (p.intent === 'QUERY_CASH_BALANCE' || p.intent === 'QUERY_BANK_BALANCE')) {
      s *= 0.25;
    }
    if (p.intent === 'QUERY_TOP_DEBTORS' && /\b(top|customers owing|who owes|debtors)\b/.test(lower)) {
      s += 0.12;
    }
    if (p.intent === 'QUERY_GST_PAYABLE' && /\bgst\b/.test(lower)) {
      s += 0.15;
    }
    if (p.intent === 'QUERY_STOCK' && /\b(stock|quantity|qty)\b/.test(lower)) {
      s += 0.12;
    }
    if (p.intent === 'CORRECTION') s += 0.1;
    const prev = byIntent.get(p.intent);
    if (!prev || s > prev.score) {
      byIntent.set(p.intent, { intent: p.intent, score: s, language: p.language });
    }
  }
  const scores = Array.from(byIntent.values());
  scores.sort((a, b) => b.score - a.score);
  return scores;
}

function scorePattern(p: PhrasePattern, text: string): number {
  if (p.intent === 'QUERY_CASH_BALANCE' && !/\b(cash|nagad|naqad)\b/.test(text)) return 0;
  if (p.intent === 'QUERY_BANK_BALANCE' && !/\b(bank|account|khate)\b/.test(text)) return 0;
  let hits = 0;
  for (const t of p.tokens) {
    if (tokenMatch(text, t)) hits++;
  }
  if (!hits) return 0;
  if ((p.intent === 'QUERY_CASH_BALANCE' || p.intent === 'QUERY_BANK_BALANCE') && hits === 1 && !/\b(balance|what|how|nagad|naqad|batao)\b/.test(text)) {
    return 0.35;
  }
  return Math.min(1, 0.7 + (hits - 1) * 0.15);
}

function tokenMatch(text: string, phrase: string): boolean {
  if (!phrase) return false;
  if (phrase.includes(' ')) return text.includes(phrase);
  return new RegExp('\\b' + escapeRegex(phrase) + '\\b').test(text);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface IntentDecision {
  intent: IntentName;
  score: number;
  margin: number;
  alternatives: { intent: IntentName; score: number }[];
  language: 'en' | 'hi' | 'kn' | 'mixed';
  isUnknown: boolean;
}

const MARGIN = 0.05;

export function decideIntent(text: string): IntentDecision {
  const scored = scoreIntents(text);
  if (!scored.length) {
    return { intent: 'UNKNOWN', score: 0, margin: 0, alternatives: [], language: 'en', isUnknown: true };
  }
  const top = scored[0];
  const second = scored[1];
  const margin = top.score - (second?.score ?? 0);
  if (second && margin < MARGIN) {
    return {
      intent: 'UNKNOWN',
      score: top.score,
      margin,
      alternatives: scored.slice(0, 3).map((s) => ({ intent: s.intent, score: s.score })),
      language: 'mixed',
      isUnknown: true,
    };
  }
  return {
    intent: top.intent,
    score: top.score,
    margin,
    alternatives: scored.slice(0, 3).map((s) => ({ intent: s.intent, score: s.score })),
    language: top.language,
    isUnknown: false,
  };
}
