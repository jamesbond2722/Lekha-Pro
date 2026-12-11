export interface ParsedHindiAmount {
  paise: number | null;
  rupees: number | null;
  alternatives: { paise: number; label: string }[];
  issues: string[];
}

export const HINDI_0_99: Record<string, number> = {
  shunya: 0, ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, paach: 5,
  che: 6, chhah: 6, chhe: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, no: 9,
  das: 10, dus: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
  solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20, bis: 20,
  ikkis: 21, bais: 22, teis: 23, chobbis: 24, pachees: 25, pachas: 50, chhabbis: 26,
  sattais: 27, atthais: 28, untees: 29, tees: 30, ikattis: 31, battis: 32,
  taintis: 33, chauntis: 34, paintis: 35, chhattis: 36, saintis: 37,
  adtis: 38, untalis: 39, chalis: 40, iktalis: 41, bayalis: 42, taintalis: 43,
  chavalis: 44, paintalis: 45, chhiyalis: 46, saintalis: 47, adtalis: 48,
  unchas: 49, ikyavan: 51, bavan: 52, tirpan: 53, chauvan: 54,
  pachpan: 55, chhappan: 56, sattavan: 57, atthavan: 58, unsath: 59,
  saath: 60, iksath: 61, basath: 62, tirsath: 63, chausath: 64, paisath: 65,
  chhiyasath: 66, sarsath: 67, arsath: 68, unhattar: 69, sattar: 70,
  ikhattar: 71, bahattar: 72, tihattar: 73, chauhattar: 74, pachattar: 75,
  chhihattar: 76, satahattar: 77, athhattar: 78, unasi: 79, assi: 80,
  ikyasi: 81, bayasi: 82, tirasi: 83, chaurasi: 84, pachasi: 85, chhiyasi: 86,
  sattasi: 87, atthasi: 88, navasi: 89, nabbe: 90, ikyanve: 91, banve: 92,
  tiranve: 93, chauranve: 94, pachanve: 95, chhiyanve: 96, sattanve: 97,
  atthanve: 98, ninyanve: 99,
};

export const HINDI_SCALES: Record<string, number> = {
  sau: 100, hazar: 1000, hazaar: 1000, hajaar: 1000, hajar: 1000,
  lakh: 100000, lac: 100000, lakhon: 100000, lakho: 100000,
  crore: 10000000, karod: 10000000,
};

const SPECIAL: { pattern: RegExp; delta?: number; mult?: number }[] = [
  { pattern: /\bdedh\b/, mult: 1.5 },
  { pattern: /\bdhai\b|\bdhaai\b/, mult: 2.5 },
  { pattern: /\bsava\b/, delta: 0.25 },
  { pattern: /\bsaade\b/, delta: 0.5 },
  { pattern: /\bpaune\b/, delta: -0.25 },
];

export function parseHindiAmount(raw: string): ParsedHindiAmount {
  const issues: string[] = [];
  const alternatives: { paise: number; label: string }[] = [];

  const lower = raw.toLowerCase().replace(/[^a-z0-9. ]/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = lower.split(' ').filter(Boolean);
  if (!tokens.length) return { paise: null, rupees: null, alternatives, issues: ['empty'] };

  let totalRupees = 0;
  let i = 0;
  let seenAny = false;

  while (i < tokens.length) {
    const t = tokens[i];

    const special = SPECIAL.find((s) => s.pattern.test(t));
    if (special) {
      const nextVal = peekValue(tokens[i + 1]);
      if (nextVal === null) {
        issues.push('unparsed_special');
        return { paise: null, rupees: null, alternatives, issues };
      }
      const nextScaleTok = tokens[i + 2];
      const nextScale = nextScaleTok && nextScaleTok in HINDI_SCALES ? HINDI_SCALES[nextScaleTok] : null;
      if (special.mult !== undefined) {
        totalRupees += Math.round(special.mult * nextVal * (nextScale ?? 1));
        seenAny = true;
        i += nextScale ? 3 : 2;
      } else {
        const d = special.delta ?? 0;
        if (tokens[i + 1] in HINDI_SCALES) {
          totalRupees += Math.round((1 + d) * nextVal);
          seenAny = true;
          i += 2;
        } else {
          totalRupees += Math.round((nextVal + d) * (nextScale ?? 1));
          seenAny = true;
          i += nextScale ? 3 : 2;
        }
      }
      continue;
    }

    if (/^\d+$/.test(t)) {
      const num = parseInt(t, 10);
      const nxt = tokens[i + 1];
      if (nxt && nxt in HINDI_SCALES) {
        totalRupees += num * HINDI_SCALES[nxt];
        seenAny = true;
        i += 2;
        continue;
      }
      totalRupees += num;
      seenAny = true;
      i++;
      continue;
    }

    if (t in HINDI_SCALES) {
      const scale = HINDI_SCALES[t];
      if (totalRupees === 0 && !seenAny) {
        totalRupees = 1 * scale;
      } else {
        totalRupees *= scale;
      }
      seenAny = true;
      i++;
      continue;
    }

    const v = HINDI_0_99[t];
    if (v !== undefined) {
      const nxt = tokens[i + 1];
      if (nxt && nxt in HINDI_SCALES && HINDI_SCALES[nxt] >= 100) {
        totalRupees += v * HINDI_SCALES[nxt];
        seenAny = true;
        i += 2;
        continue;
      }
      totalRupees += v;
      seenAny = true;
      i++;
      continue;
    }

    if (t === 'rupaye' || t === 'rupee' || t === 'rupai' || t === 'paisa' || t === 'paise' || t === 'only') {
      i++;
      continue;
    }

    issues.push('unknown_word:' + t);
    return { paise: null, rupees: null, alternatives, issues };
  }

  if (!seenAny) return { paise: null, rupees: null, alternatives, issues: [...issues, 'no_number'] };
  return { paise: totalRupees * 100, rupees: totalRupees, alternatives, issues };
}

function peekValue(t: string | undefined): number | null {
  if (!t) return null;
  if (/^\d+$/.test(t)) return parseInt(t, 10);
  if (t in HINDI_0_99) return HINDI_0_99[t];
  if (t in HINDI_SCALES) return HINDI_SCALES[t];
  return null;
}
