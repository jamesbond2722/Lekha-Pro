import { parseIndianSpokenAmount } from '../numberWords/indianSpeech';
import { parseSpokenDate } from '../dates/spoken';
import { MODE_WORDS } from './phrases';

export interface Slot {
  value: string | number | null;
  confidence: number;
  alternatives?: { value: string | number; confidence: number }[];
  raw?: string;
}

export interface ExtractedSlots {
  party?: Slot;
  item?: Slot;
  amount?: Slot;
  mode?: Slot;
  date?: Slot;
  narration?: Slot;
  period?: Slot;
  count?: Slot;
  leftover: string[];
}

export function extractSlots(text: string, today: string): ExtractedSlots {
  const raw = text.replace(/\s+/g, ' ').trim();
  const lower = raw.toLowerCase();
  const out: ExtractedSlots = { leftover: [] };
  const consumed: [number, number][] = [];

  const mode = findMode(lower);
  if (mode) {
    out.mode = { value: mode.value, confidence: 0.95, raw: mode.text };
    consumed.push([mode.start, mode.end]);
  }

  const amount = findAmount(raw);
  if (amount) {
    out.amount = {
      value: amount.paise,
      confidence: amount.lowConfidence ? 0.5 : 0.9,
      alternatives: amount.alternatives.map((a) => ({ value: a.paise, confidence: 0.4 })),
      raw: amount.text,
    };
    consumed.push([amount.start, amount.end]);
  }

  const date = findDate(raw, today);
  if (date) {
    out.date = {
      value: date.value,
      confidence: date.lowConfidence ? 0.5 : 0.9,
      alternatives: date.alternatives.map((a) => ({ value: a.value, confidence: 0.4 })),
      raw: date.text,
    };
    consumed.push([date.start, date.end]);
  }

  const period = findPeriod(lower);
  if (period) {
    out.period = { value: period.value, confidence: 0.9, raw: period.text };
    consumed.push([period.start, period.end]);
  }

  const count = findCount(lower);
  if (count) {
    out.count = { value: count.value, confidence: 0.9, raw: count.text };
    consumed.push([count.start, count.end]);
  }

  const narration = findNarration(raw);
  if (narration) {
    out.narration = { value: narration.value, confidence: 0.85, raw: narration.text };
    consumed.push([narration.start, narration.end]);
  }

  const item = findItem(raw, consumed);
  if (item) {
    out.item = { value: item.value, confidence: 0.88, raw: item.text };
    consumed.push([item.start, item.end]);
  }

  const party = findParty(raw, consumed);
  if (party) {
    out.party = { value: party.value, confidence: party.confidence, raw: party.text };
    consumed.push([party.start, party.end]);
  }

  out.leftover = leftoverWords(raw, consumed);
  return out;
}

function findMode(lower: string): { value: string; text: string; start: number; end: number } | null {
  for (const [w, v] of Object.entries(MODE_WORDS)) {
    const re = new RegExp('(^|\\s)' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$)', 'i');
    const m = re.exec(lower);
    if (m) return { value: v, text: w, start: m.index + m[1].length, end: m.index + m[1].length + w.length };
  }
  return null;
}

function findAmount(raw: string): {
  paise: number;
  lowConfidence: boolean;
  alternatives: { paise: number; label: string }[];
  text: string;
  start: number;
  end: number;
} | null {
  const numWord = '(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|lac|lakhs|lacs|crore|crores|a|and|point|dot|ek|do|teen|char|chaar|paanch|panch|paach|sau|hazaar|hazar|hajaar|dedh|dhai|sava|saade|paune|pachas|bees|tees|chalis|saath|sattar|assi|nabbe)';
  const re = new RegExp(
    `(?:\\b(?:rs\\.?|inr|rupees|rupaye)\\s*)?(?:\\d+(?:,\\d{2,3})*(?:\\.\\d+)?(?:\\s*(?:k|${numWord}))*|${numWord}(?:\\s+${numWord})*)(?:\\s*(?:rupees|rupaye|rs\\.?|inr|paise|paisa|only))?`,
    'gi',
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const phrase = m[0].trim();
    if (!phrase || /^(?:a|and)$/i.test(phrase)) continue;
    if (!/\d|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|lac|crore|ek|do|teen|char|paanch|panch|sau|hazaar|dedh|dhai|sava|saade|paune|pachas|bees|tees|chalis|saath|sattar|assi|nabbe/i.test(phrase)) continue;
    const parsed = parseIndianSpokenAmount(phrase);
    if (parsed.paise !== null) {
      return {
        paise: parsed.paise,
        lowConfidence: parsed.lowConfidence,
        alternatives: parsed.alternatives,
        text: phrase,
        start: m.index,
        end: m.index + m[0].length,
      };
    }
  }
  return null;
}

function findDate(raw: string, today: string): {
  value: string;
  lowConfidence: boolean;
  alternatives: { value: string; label: string }[];
  text: string;
  start: number;
  end: number;
} | null {
  const m = raw.match(/\b(?:today|yesterday|tomorrow|aaj|kal|nale|pardhan|parson|parso|last\s+\w+|this\s+\w+|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+\w+(?:\s+\d{2,4})?)\b/i);
  if (!m) return null;
  const word = m[0].toLowerCase();
  if (word === 'parso') {
    const parsed = parseSpokenDate('parson', today);
    if (parsed.date) return { value: parsed.date, lowConfidence: false, alternatives: [], text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length };
  }
  const parsed = parseSpokenDate(m[0], today);
  if (!parsed.date && !parsed.alternatives.length) return null;
  return {
    value: parsed.date ?? parsed.alternatives[0].date,
    lowConfidence: parsed.lowConfidence,
    alternatives: parsed.alternatives.map((a) => ({ value: a.date, label: a.label })),
    text: m[0],
    start: m.index ?? 0,
    end: (m.index ?? 0) + m[0].length,
  };
}

function findNarration(raw: string): { value: string; text: string; start: number; end: number } | null {
  const m = raw.match(/\b(?:towards|against)\s+([a-z0-9 ,.&'-]+?)(?=$|\b(?:in|by|cash|bank|upi|cheque|neft|online)\b)/i);
  if (!m) return null;
  const phrase = m[0];
  return { value: m[1].trim(), text: phrase, start: m.index ?? 0, end: (m.index ?? 0) + phrase.length };
}

function findItem(raw: string, consumed: [number, number][]): { value: string; text: string; start: number; end: number } | null {
  const lower = raw.toLowerCase();
  const m = lower.match(/\b(?:stock|quantity|qty)\s+(?:of|for)\s+([a-z0-9 .&'-]+?)(?=$|\s+(?:in|today|this|last|\?))/i);
  if (!m) return null;
  const itemText = m[1].trim();
  if (!itemText) return null;
  const start = (m.index ?? 0) + m[0].indexOf(itemText);
  if (overlaps(start, start + itemText.length, consumed)) return null;
  return { value: itemText, text: itemText, start, end: start + itemText.length };
}

function findParty(raw: string, consumed: [number, number][]): {
  value: string;
  confidence: number;
  text: string;
  start: number;
  end: number;
} | null {
  const lower = raw.toLowerCase();
  const anchors = [
    // Hindi postposition: "Sample Customer A se cash mila" or "Sample Supplier A ko payment diya"
    { re: /\b([a-z][a-z0-9 .&'-]{1,40}?)\s+(?:se|ko|ka|ki|ke)\b(?=\s+(?:cash|bank|upi|nagad|naqad|mila|mile|aaya|diya|diye|bhara|kitna|baki|baaki|hisaab|balance|payment|receipt)\b|$)/i },
    { re: /\b(?:received|got|receipt)\s+(?:rs\.?\s*[\d,.]+\s+)?(?:from)\s+(.+?)(?=\s+(?:in|by|via|through|towards|for|cash|bank|upi|cheque|neft|online|today|yesterday|aaj)\b|$)/i },
    { re: /\b(?:paid|payment)\s+(?:rs\.?\s*[\d,.]+\s+)?(?:to)\s+(.+?)(?=\s+(?:in|by|via|through|towards|for|cash|bank|upi|cheque|neft|online|today|yesterday|aaj)\b|$)/i },
    { re: /\b(?:balance of|balance for|how much does|owes?|due from|due to)\s+(.+?)(?=\s+(?:owe|owes|have|is|are|today|this|last|\?)|$)/i },
    { re: /\b(?:from|to|of)\s+([a-z][a-z0-9 .&'-]+?)(?=\s+(?:in|by|via|through|towards|for|cash|bank|upi|cheque|neft|online|today|yesterday|aaj)\b|$)/i },
  ];
  for (const a of anchors) {
    const m = lower.match(a.re);
    if (!m) continue;
    const phrase = m[0];
    const start = m.index ?? 0;
    const partyText = m[1].trim();
    if (!partyText) continue;
    const pStart = start + phrase.indexOf(partyText);
    if (overlaps(pStart, pStart + partyText.length, consumed)) continue;
    return { value: partyText, confidence: 0.85, text: partyText, start: pStart, end: pStart + partyText.length };
  }
  return null;
}

function findPeriod(lower: string): { value: string; text: string; start: number; end: number } | null {
  const m = lower.match(/\b(today|yesterday|this month|last month|this week|last week|this year|last year|this quarter|last quarter)\b/);
  if (!m) return null;
  return { value: m[1], text: m[1], start: m.index ?? 0, end: (m.index ?? 0) + m[1].length };
}

function findCount(lower: string): { value: number; text: string; start: number; end: number } | null {
  const m = lower.match(/\b(top|first|last)\s+(\d+|five|ten|three)\b/);
  if (!m) return null;
  const w = m[2];
  const map: Record<string, number> = { five: 5, ten: 10, three: 3 };
  const n = /^\d+$/.test(w) ? parseInt(w, 10) : map[w] ?? null;
  if (n === null) return null;
  return { value: n, text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length };
}

function overlaps(s: number, e: number, spans: [number, number][]): boolean {
  for (const [a, b] of spans) {
    if (s < b && e > a) return true;
  }
  return false;
}

function leftoverWords(raw: string, consumed: [number, number][]): string[] {
  const mask = new Array(raw.length).fill(false);
  for (const [a, b] of consumed) for (let i = a; i < b; i++) mask[i] = true;
  let s = '';
  for (let i = 0; i < raw.length; i++) s += mask[i] ? ' ' : raw[i];
  return s.split(/\s+/).map((w) => w.trim()).filter(Boolean);
}
