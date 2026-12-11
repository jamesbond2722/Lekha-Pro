// path: voice-engine/src/numberWords/english.ts
// English spoken-number parsing. Amounts are in PAISE (rupees * 100) unless
// the caller asks for a pure number via parseNumberOnly.
//
// Rule of thumb: "twelve thousand five hundred" = Rs 12,500 = 1,250,000 paise.

export interface ParsedAmount {
  paise: number | null;
  rupees: number | null;
  alternatives: { paise: number; label: string }[];
  issues: string[];
}

const ONES: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const SCALES: Record<string, number> = {
  hundred: 100, thousand: 1000, lakh: 100000, lac: 100000, lakhs: 100000, lacs: 100000,
  million: 1000000, crore: 10000000, crores: 10000000, billion: 1000000000,
};

const CONFUSABLE: [string, string][] = [
  ['thirteen', 'thirty'], ['fourteen', 'forty'], ['fifteen', 'fifty'],
  ['sixteen', 'sixty'], ['seventeen', 'seventy'], ['eighteen', 'eighty'],
  ['nineteen', 'ninety'], ['ten', 'tin'], ['two', 'to'], ['four', 'for'],
];

const DECIMAL_WORDS = new Set(['point', 'dot']);

export function parseEnglishAmount(raw: string): ParsedAmount {
  const issues: string[] = [];
  const alternatives: { paise: number; label: string }[] = [];

  const tokens = tokenize(raw);
  if (!tokens.length) return { paise: null, rupees: null, alternatives, issues: ['empty'] };

  const hasPaise = tokens.some(t => t === 'paise' || t === 'paisa');
  const cleanTokens = tokens.filter(t => t !== 'rupees' && t !== 'rupee' && t !== 'rs' && t !== 'inr' && t !== 'and' && t !== 'paise' && t !== 'paisa' && t !== 'only');

  // Support '12k', '2.5 lakh', 'one point five lakh'
  const expanded = expandKTokens(cleanTokens);
  const split = splitAtDecimal(expanded);
  const integer = evalWords(split.intPart);
  if (integer === null) {
    if (looksLikeDigitSequence(expanded)) {
      const d = digitSequence(expanded);
      if (d !== null) return { paise: d * 100, rupees: d, alternatives, issues };
    }
    return { paise: null, rupees: null, alternatives, issues: [...issues, 'unparsed'] };
  }

  let rupees = integer;
  let paise = 0;
  if (split.fracPart.length) {
    const last = split.fracPart[split.fracPart.length - 1];
    const tailScale = SCALES[normalizeNumberWord(last)];
    if (tailScale && tailScale >= 100) {
      const fracNumTokens = split.fracPart.slice(0, -1);
      const fracVal = evalWords(fracNumTokens);
      if (fracVal !== null) {
        const denom = Math.pow(10, String(fracVal).length);
        const total = Math.round((integer + fracVal / denom) * tailScale);
        rupees = total;
      }
    } else {
      const fraction = evalWords(split.fracPart);
      if (fraction !== null) {
        paise = Math.round(fraction * 100);
        if (paise >= 100) paise = paise % 100;
      }
    }
  }
  if (hasPaise && !split.fracPart.length) {
    rupees = 0;
    paise = integer;
  }

  const confusables = detectConfusable(cleanTokens);
  if (confusables.length) {
    for (const c of confusables) {
      const alt = evalWords(tokens.map(t => t === c.replaceWith ? c.original : t));
      if (alt !== null && alt !== integer) {
        alternatives.push({ paise: alt * 100 + paise, label: c.note });
      }
    }
  }

  const totalPaise = rupees * 100 + paise;
  if (Math.abs(totalPaise) > 1_00_00_00_000 * 100) {
    issues.push('amount_too_large');
    return { paise: totalPaise, rupees: totalPaise / 100, alternatives, issues };
  }

  return { paise: totalPaise, rupees: totalPaise / 100, alternatives, issues };
}

export function parseEnglishNumber(raw: string): number | null {
  const tokens = tokenize(raw);
  if (!tokens.length) return null;
  if (looksLikeDigitSequence(tokens)) return digitSequence(tokens);
  return evalWords(tokens);
}

function expandKTokens(tokens: string[]): string[] {
  const out: string[] = [];
  for (const t of tokens) {
    const km = t.match(/^(\d+(?:\.\d+)?)k$/);
    if (km) {
      if (km[1].includes('.')) {
        const [i, f] = km[1].split('.');
        out.push(i, 'point', f, 'thousand');
      } else {
        out.push(km[1], 'thousand');
      }
      continue;
    }
    const dm = t.match(/^(\d+)\.(\d+)$/);
    if (dm) {
      out.push(dm[1], 'point', dm[2]);
      continue;
    }
    out.push(t);
  }
  return out;
}

function tokenize(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9 .]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function splitAtDecimal(tokens: string[]): { intPart: string[]; fracPart: string[] } {
  const idx = tokens.findIndex(t => DECIMAL_WORDS.has(t));
  if (idx === -1) return { intPart: tokens, fracPart: [] };
  return { intPart: tokens.slice(0, idx), fracPart: tokens.slice(idx + 1) };
}

function evalWords(tokens: string[]): number | null {
  if (!tokens.length) return 0;
  let total = 0;
  let current = 0;
  let seenAny = false;

  for (const raw of tokens) {
    const t = normalizeNumberWord(raw);
    if (t === 'and') continue;
    if (t === 'a') {
      if (current === 0) current = 1;
      seenAny = true;
      continue;
    }

    if (isDigits(t)) {
      current = current * Math.pow(10, t.length) + parseInt(t, 10);
      seenAny = true;
      continue;
    }

    if (t === 'hundred') {
      if (current === 0) current = 1;
      current *= 100;
      seenAny = true;
      continue;
    }

    if (t in SCALES) {
      if (current === 0) current = 1;
      total += current * SCALES[t];
      current = 0;
      seenAny = true;
      continue;
    }

    const val = ONES[t] ?? TENS[t];
    if (val !== undefined) {
      current += val;
      seenAny = true;
      continue;
    }

    return null;
  }
  if (!seenAny) return null;
  return total + current;
}

function normalizeNumberWord(w: string): string {
  if (w in ONES || w in TENS || w in SCALES) return w;
  // Common spelling variants
  if (w === 'paanch' || w === 'paach' || w === 'panch') return 'five';
  if (w === 'hazaar' || w === 'hajaar' || w === 'hazar') return 'thousand';
  if (w === 'sau') return 'hundred';
  if (w === 'fourty') return 'forty';
  if (w === 'lakhs' || w === 'lacs') return 'lakh';
  if (w === 'crores') return 'crore';
  return w;
}

function isDigits(t: string): boolean {
  return /^[0-9]+$/.test(t);
}

function looksLikeDigitSequence(tokens: string[]): boolean {
  return tokens.length >= 2 && tokens.every(t => ONES[t] !== undefined && ONES[t] >= 0 && ONES[t] <= 9);
}

function digitSequence(tokens: string[]): number | null {
  let s = '';
  for (const t of tokens) {
    if (ONES[t] === undefined) return null;
    s += String(ONES[t]);
  }
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

interface Confusable { replaceWith: string; original: string; note: string }

function detectConfusable(tokens: string[]): Confusable[] {
  const out: Confusable[] = [];
  for (const t of tokens) {
    for (const [a, b] of CONFUSABLE) {
      if (t === a) out.push({ replaceWith: a, original: b, note: `${a} vs ${b}` });
      if (t === b) out.push({ replaceWith: b, original: a, note: `${b} vs ${a}` });
    }
  }
  return out;
}
