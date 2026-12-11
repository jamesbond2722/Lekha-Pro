// path: src/extract/amountWords.ts
import type { Issue, Word, BBox } from '../core/types';
import type { Line } from '../layout/lines';
import type { PageZones } from '../layout/zones';
import { wordsToPaise } from '../core/numberWords';

export interface AmountWordsResult {
  paise: number | null;
  where?: BBox;
  raw: string;
  issues: Issue[];
}

const TRIGGERS = ['amount in words', 'in words', 'rupees', 'rs', 'inr'];

export function findAmountInWords(zones: PageZones): AmountWordsResult {
  const issues: Issue[] = [];
  const anyZones = zones as any;
  const lines: Line[] = anyZones.lines ?? [];

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].text.toLowerCase();
    if (!TRIGGERS.some(x => t.includes(x))) continue;
    const collected = collectSentence(lines, i);
    if (!collected) continue;
    const cleanSentence = collected.text.replace(/^(amount\s+in\s+words|in\s+words)\s*:?\s*/i, '');
    const parsed = wordsToPaise(cleanSentence);
    if (parsed.paise !== null) {
      return { paise: parsed.paise, where: collected.where, raw: collected.text, issues };
    }
    issues.push({
      code: 'AMOUNT_WORDS_UNPARSED', severity: 'warn',
      message: `Could not parse amount-in-words: "${collected.text.slice(0, 80)}"`,
    });
  }

  return { paise: null, raw: '', issues };
}

function collectSentence(lines: Line[], start: number): { text: string; where: BBox } | null {
  const parts: string[] = [];
  let where: BBox | undefined;
  const first = lines[start];
  for (let i = start; i < lines.length && i < start + 3; i++) {
    const ln = lines[i];
    if (i > start && /total|declaration|bank|terms/i.test(ln.text)) break;
    parts.push(ln.text);
    if (!where) {
      const firstWord: Word | undefined = ln.words[0];
      if (firstWord) where = { page: 0, x: firstWord.x, y: firstWord.y, w: firstWord.w, h: firstWord.h };
    }
    if (/\bonly\b/i.test(ln.text)) break;
  }
  if (!parts.length) return null;
  return { text: parts.join(' ').replace(/\s+/g, ' ').trim(), where: where ?? { page: 0, x: 0, y: first.y, w: 0, h: 0 } };
}
