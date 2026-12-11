// path: voice-engine/src/numberWords/kannada.ts
// Kannada number words in Latin letters.
// EVERY WORD BELOW IS MARKED UNVERIFIED. A native speaker must correct this table.
// The table is plain data so corrections do not touch code.

export interface ParsedKannadaAmount {
  paise: number | null;
  rupees: number | null;
  alternatives: { paise: number; label: string }[];
  issues: string[];
}

export const KANNADA_0_19: Record<string, number> = {
  sunna: 0, sonne: 0, ondu: 1, ondh: 1, eradu: 2, yeradu: 2, mooru: 3, muru: 3,
  naalku: 4, nalku: 4, aidu: 5, aydu: 5, aaru: 6, aru: 6, elu: 7, yelu: 7,
  entu: 8, yentu: 8, ombattu: 9, ombhattu: 9, hattu: 10, hadtu: 10,
  hannondu: 11, hanneradu: 12, hadimooru: 13, hadinalku: 14, hadinaidu: 15,
  hadinaaru: 16, hadinelu: 17, hadinentu: 18, hattombattu: 19,
};

export const KANNADA_TENS: Record<string, number> = {
  ippattu: 20, ippattondu: 21, ippatteradu: 22, ippattamooru: 23,
  ippattanalku: 24, ippattaidu: 25, ippattaaru: 26, ippattelu: 27,
  ippattentu: 28, ippattombattu: 29,
  moovattu: 30, nalavattu: 40, naivattu: 40, aivattu: 50, aruvattu: 60,
  eppattu: 70, embattu: 80, tombattu: 90,
};

export const KANNADA_SCALES: Record<string, number> = {
  nooru: 100, nura: 100, savira: 1000, saavira: 1000,
  laksha: 100000, lakshha: 100000, koti: 10000000, kOti: 10000000,
};

export function parseKannadaAmount(raw: string): ParsedKannadaAmount {
  const issues: string[] = [];
  const alternatives: { paise: number; label: string }[] = [];
  const lower = raw.toLowerCase().replace(/[^a-z0-9. ]/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = lower.split(' ').filter(Boolean);
  if (!tokens.length) return { paise: null, rupees: null, alternatives, issues: ['empty'] };

  let totalRupees = 0;
  let seenAny = false;
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];

    if (t === 'rupayi' || t === 'rupai' || t === 'rupee' || t === 'paise' || t === 'paisa' || t === 'only') {
      i++;
      continue;
    }

    if (t in KANNADA_SCALES) {
      const scale = KANNADA_SCALES[t];
      if (!seenAny) totalRupees = scale;
      else totalRupees *= scale;
      seenAny = true;
      i++;
      continue;
    }

    const val = KANNADA_0_19[t] ?? KANNADA_TENS[t];
    if (val !== undefined) {
      const nxt = tokens[i + 1];
      if (nxt && nxt in KANNADA_SCALES && KANNADA_SCALES[nxt] >= 100) {
        totalRupees += val * KANNADA_SCALES[nxt];
        seenAny = true;
        i += 2;
        continue;
      }
      totalRupees += val;
      seenAny = true;
      i++;
      continue;
    }

    issues.push('unverified_word:' + t);
    return { paise: null, rupees: null, alternatives, issues };
  }

  if (!seenAny) return { paise: null, rupees: null, alternatives, issues: [...issues, 'no_number'] };
  return { paise: totalRupees * 100, rupees: totalRupees, alternatives, issues };
}
