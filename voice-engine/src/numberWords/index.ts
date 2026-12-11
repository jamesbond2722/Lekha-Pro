// path: voice-engine/src/numberWords/index.ts
import { parseEnglishAmount, parseEnglishNumber } from './english';
import { parseHindiAmount } from './hindi';
import { parseKannadaAmount } from './kannada';

export type Language = 'auto' | 'en' | 'hi' | 'kn';

export interface ParsedSpokenAmount {
  paise: number | null;
  alternatives: { paise: number; label: string }[];
  language: Language;
  issues: string[];
  lowConfidence: boolean;
}

const CONFUSABLE_10X: [number, number][] = [
  [100000, 1000000], [10000000, 1000000], [10000, 1000], [100000, 10000],
];

export function parseSpokenAmount(text: string, opts: { language?: Language } = {}): ParsedSpokenAmount {
  const lang = opts.language ?? 'auto';
  const attempts: { lang: Language; paise: number | null; issues: string[]; alternatives: { paise: number; label: string }[] }[] = [];

  if (lang === 'auto' || lang === 'en') {
    const r = parseEnglishAmount(text);
    attempts.push({ lang: 'en', paise: r.paise, issues: r.issues, alternatives: r.alternatives });
  }
  if (lang === 'auto' || lang === 'hi') {
    const r = parseHindiAmount(text);
    attempts.push({ lang: 'hi', paise: r.paise, issues: r.issues, alternatives: r.alternatives });
  }
  if (lang === 'auto' || lang === 'kn') {
    const r = parseKannadaAmount(text);
    attempts.push({ lang: 'kn', paise: r.paise, issues: r.issues, alternatives: r.alternatives });
  }

  const good = attempts.filter(a => a.paise !== null);
  if (!good.length) {
    return { paise: null, alternatives: [], language: lang, issues: ['unparsed'], lowConfidence: true };
  }
  good.sort((a, b) => (b.paise ?? 0) - (a.paise ?? 0));
  const top = good[0];
  const allAlt: { paise: number; label: string }[] = [];
  for (const g of good) for (const a of g.alternatives) allAlt.push(a);
  for (let i = 1; i < good.length; i++) {
    allAlt.push({ paise: good[i].paise!, label: `reading as ${good[i].lang}` });
  }

  let lowConfidence = false;
  const topAbs = Math.abs(top.paise!);
  if (topAbs > 1_00_00_000 * 100) {
    lowConfidence = true;
  }
  for (const [a, b] of CONFUSABLE_10X) {
    if ((topAbs >= a && topAbs < b) || (topAbs >= b && topAbs < a * 10)) {
      for (const alt of allAlt) {
        if (Math.abs(alt.paise) >= Math.min(a, b) && Math.abs(alt.paise) <= Math.max(a, b)) {
          lowConfidence = true;
          break;
        }
      }
    }
  }

  return { paise: top.paise, alternatives: allAlt, language: top.lang, issues: top.issues, lowConfidence };
}

export { parseEnglishAmount, parseEnglishNumber, parseHindiAmount, parseKannadaAmount };
