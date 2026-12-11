/**
 * LekhaPro: Phase P22 — High-End Entry Chat Enhancements (Offline, Zero LLM)
 *  1. Ledger Disambiguation: returns exact match or top clickable candidates.
 *  2. Expanded Accounting Intents: Top Debtors/Creditors, GST Payable, Sales/Purchase Summary,
 *     Cancel-Last, and Explain Voucher.
 *  3. Whisper PC Benchmark Recommender: picks the best model with real-time factor < 1.0.
 */

export interface ChatLedgerRef {
  id: string;
  name: string;
  groupName?: string;
}

export interface DisambiguationResult {
  kind: 'exact' | 'ambiguous' | 'none';
  matched?: ChatLedgerRef;
  candidates: ChatLedgerRef[];
}

export function findLedgerCandidates(
  rawQuery: string,
  ledgers: ChatLedgerRef[],
  limit: number = 5
): DisambiguationResult {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return { kind: 'none', candidates: [] };

  const exact = ledgers.find((l) => l.name.trim().toLowerCase() === q);
  if (exact) return { kind: 'exact', matched: exact, candidates: [exact] };

  const words = q.split(/\s+/).filter(Boolean);
  const matches = ledgers.filter((l) => {
    const name = l.name.toLowerCase();
    return words.every((w) => name.includes(w));
  });

  if (matches.length === 0) return { kind: 'none', candidates: [] };
  if (matches.length === 1) return { kind: 'exact', matched: matches[0], candidates: matches };

  return {
    kind: 'ambiguous',
    candidates: matches.slice(0, limit)
  };
}

export type ExpandedChatIntent =
  | { kind: 'TOP_DEBTORS' }
  | { kind: 'TOP_CREDITORS' }
  | { kind: 'GST_PAYABLE' }
  | { kind: 'SALES_SUMMARY' }
  | { kind: 'CANCEL_LAST' }
  | { kind: 'EXPLAIN_VOUCHER'; voucherNumber: string };

export function detectExpandedChatIntent(rawInput: string): ExpandedChatIntent | null {
  const t = (rawInput || '').trim();
  if (!t) return null;

  if (/\b(who owes me|top debtors|receivables|pending from customers)\b/i.test(t)) {
    return { kind: 'TOP_DEBTORS' };
  }
  if (/\b(whom do i owe|who do i owe|top creditors|payables|pending to suppliers)\b/i.test(t)) {
    return { kind: 'TOP_CREDITORS' };
  }
  if (/\b(gst payable|gst liability|tax payable|net gst)\b/i.test(t)) {
    return { kind: 'GST_PAYABLE' };
  }
  if (/\b(sales this month|total sales|sales summary|how much sales)\b/i.test(t)) {
    return { kind: 'SALES_SUMMARY' };
  }
  if (/\b(cancel last|undo last|delete last entry|reverse last)\b/i.test(t)) {
    return { kind: 'CANCEL_LAST' };
  }
  const explain = /\bexplain\s+(?:voucher|entry|bill|invoice)?\s*#?([a-zA-Z0-9\/-]+)\b/i.exec(t);
  if (explain) {
    return { kind: 'EXPLAIN_VOUCHER', voucherNumber: explain[1] };
  }
  return null;
}

export interface WhisperBenchmarkRecommendation {
  realTimeFactor: number;
  recommendedModel: 'base' | 'small' | 'large-v3-turbo';
  summary: string;
}

export function recommendWhisperModelFromMs(
  transcribeMs: number,
  clipSeconds: number = 3
): WhisperBenchmarkRecommendation {
  const safeClip = Math.max(0.5, clipSeconds);
  const rtf = Number(((Math.max(10, transcribeMs) / 1000) / safeClip).toFixed(2));

  if (rtf <= 0.45) {
    return {
      realTimeFactor: rtf,
      recommendedModel: 'large-v3-turbo',
      summary: `Fast PC detected (RTF ${rtf}x). Recommended: Best (ggml-large-v3-turbo-q5_0.bin).`
    };
  }
  if (rtf <= 0.95) {
    return {
      realTimeFactor: rtf,
      recommendedModel: 'small',
      summary: `Balanced PC detected (RTF ${rtf}x). Recommended: Accurate (ggml-small-q5_1.bin).`
    };
  }
  return {
    realTimeFactor: rtf,
    recommendedModel: 'base',
    summary: `Lightweight PC detected (RTF ${rtf}x). Recommended: Fast (ggml-base.bin).`
  };
}
