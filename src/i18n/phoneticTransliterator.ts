import type { AppLanguage } from './types';

interface ScriptTable {
  indVowels: Record<string, string>;
  matras: Record<string, string>;
  consonants: Record<string, string>;
  virama: string;
  anusvara: string;
  nukta?: string;
}

const KN_TABLE: ScriptTable = {
  indVowels: { a: 'ಅ', aa: 'ಆ', i: 'ಇ', ii: 'ಈ', u: 'ಉ', uu: 'ಊ', e: 'ಎ', ee: 'ಏ', ai: 'ಐ', o: 'ಒ', oo: 'ಓ', au: 'ಔ' },
  matras: { a: '', aa: 'ಾ', i: 'ಿ', ii: 'ೀ', u: 'ು', uu: 'ೂ', e: 'ೆ', ee: 'ೇ', ai: 'ೈ', o: 'ೊ', oo: 'ೋ', au: 'ೌ' },
  consonants: {
    k: 'ಕ', kh: 'ಖ', g: 'ಗ', gh: 'ಘ', ng: 'ಙ',
    ch: 'ಚ', c: 'ಕ', j: 'ಜ', jh: 'ಝ', ny: 'ಞ',
    t: 'ಟ', th: 'ಥ', d: 'ಡ', dh: 'ಧ', n: 'ನ',
    p: 'ಪ', ph: 'ಫ', f: 'ಫ', b: 'ಬ', bh: 'ಭ', m: 'ಮ',
    y: 'ಯ', r: 'ರ', l: 'ಲ', v: 'ವ', w: 'ವ',
    sh: 'ಶ', s: 'ಸ', h: 'ಹ', z: 'ಜ', x: 'ಕ್ಸ್', q: 'ಕ್'
  },
  virama: '್',
  anusvara: 'ಂ'
};

const DEV_TABLE: ScriptTable = {
  indVowels: { a: 'अ', aa: 'आ', i: 'इ', ii: 'ई', u: 'उ', uu: 'ऊ', e: 'ए', ee: 'ए', ai: 'ऐ', o: 'ओ', oo: 'ओ', au: 'औ' },
  matras: { a: '', aa: 'ा', i: 'ि', ii: 'ी', u: 'ु', uu: 'ू', e: 'े', ee: 'े', ai: 'ै', o: 'ो', oo: 'ो', au: 'ौ' },
  consonants: {
    k: 'क', kh: 'ख', g: 'ग', gh: 'घ', ng: 'ङ',
    ch: 'च', c: 'क', j: 'ज', jh: 'झ', ny: 'ञ',
    t: 'ट', th: 'थ', d: 'ड', dh: 'ध', n: 'न',
    p: 'प', ph: 'फ', f: 'फ़', b: 'ब', bh: 'भ', m: 'म',
    y: 'य', r: 'र', l: 'ल', v: 'व', w: 'व',
    sh: 'श', s: 'स', h: 'ह', z: 'ज़', x: 'क्स', q: 'क'
  },
  virama: '्',
  anusvara: 'ं'
};

function makeIsciiShiftTable(offsetDelta: number, hasShortEO = false): ScriptTable {
  const shift = (ch: string) =>
    ch.replace(/[\u0C80-\u0CFF]/g, (c) => String.fromCharCode(c.charCodeAt(0) + offsetDelta));
  const mapObj = (src: Record<string, string>) =>
    Object.fromEntries(Object.entries(src).map(([k, v]) => [k, shift(v)]));
  const indVowels = mapObj(KN_TABLE.indVowels);
  const matras = mapObj(KN_TABLE.matras);
  if (!hasShortEO) {
    indVowels.e = indVowels.ee;
    indVowels.o = indVowels.oo;
    matras.e = matras.ee;
    matras.o = matras.oo;
  }
  return {
    indVowels,
    matras,
    consonants: mapObj(KN_TABLE.consonants),
    virama: shift(KN_TABLE.virama),
    anusvara: shift(KN_TABLE.anusvara)
  };
}

const TABLES: Partial<Record<AppLanguage, ScriptTable>> = {
  kn: KN_TABLE,
  hi: DEV_TABLE,
  mr: DEV_TABLE,
  te: makeIsciiShiftTable(-0x0080, true),
  ml: makeIsciiShiftTable(0x0080, true),
  gu: makeIsciiShiftTable(-0x0200, false),
  bn: makeIsciiShiftTable(-0x0300, false),
  ta: {
    indVowels: { a: 'அ', aa: 'ஆ', i: 'இ', ii: 'ஈ', u: 'உ', uu: 'ஊ', e: 'எ', ee: 'ஏ', ai: 'ஐ', o: 'ஒ', oo: 'ஓ', au: 'ஔ' },
    matras: { a: '', aa: 'ா', i: 'ி', ii: 'ீ', u: 'ு', uu: 'ூ', e: 'ெ', ee: 'ே', ai: 'ை', o: 'ொ', oo: 'ோ', au: 'ௌ' },
    consonants: {
      k: 'க', kh: 'க', g: 'க', gh: 'க', ng: 'ங', ch: 'ச', c: 'க', j: 'ஜ', jh: 'ஜ', ny: 'ஞ',
      t: 'ட', th: 'த', d: 'ட', dh: 'த', n: 'ந', p: 'ப', ph: 'ப', f: 'ப', b: 'ப', bh: 'ப',
      m: 'ம', y: 'ய', r: 'ர', l: 'ல', v: 'வ', w: 'வ', sh: 'ஷ', s: 'ஸ', h: 'ஹ', z: 'ஜ', x: 'க்ஸ', q: 'க'
    },
    virama: '்',
    anusvara: 'ம்'
  }
};

function readVowelToken(w: string, i: number): { key: string; len: number } | null {
  const two = w.slice(i, i + 2);
  if (two === 'aa' || two === 'ee' || two === 'ea' || two === 'oo' || two === 'ai' || two === 'ay' || two === 'au' || two === 'ou') {
    if (two === 'ea') return { key: 'ii', len: 2 };
    if (two === 'ay') return { key: 'ee', len: 2 };
    if (two === 'ou') return { key: 'au', len: 2 };
    return { key: two, len: 2 };
  }
  if (two === 'ei' || two === 'ey') return { key: 'ee', len: 2 };
  const one = w[i];
  if (one === 'a' || one === 'e' || one === 'i' || one === 'o' || one === 'u') {
    return { key: one, len: 1 };
  }
  return null;
}

function readConsonantToken(w: string, i: number): { key: string; len: number } | null {
  const two = w.slice(i, i + 2);
  if (['kh', 'gh', 'ng', 'ch', 'jh', 'ny', 'th', 'dh', 'ph', 'bh', 'sh'].includes(two)) {
    return { key: two, len: 2 };
  }
  if (two === 'ck') return { key: 'k', len: 2 };
  const ch = w[i];
  if (ch >= 'a' && ch <= 'z' && !'aeiou'.includes(ch)) {
    // Handle soft c before e/i/y -> s
    if (ch === 'c' && 'eiy'.includes(w[i + 1] || '')) return { key: 's', len: 1 };
    return { key: ch, len: 1 };
  }
  return null;
}

export function transliterateWordToScript(word: string, lang: AppLanguage): string {
  const table = TABLES[lang];
  if (!table || !word) return word;
  const clean = word.toLowerCase();
  if (!/^[a-z]+$/.test(clean)) return word;
  // Keep pure uppercase acronyms like GST, IDBI, SBI, HSN crisp
  if (word.length <= 5 && word === word.toUpperCase() && !['CASH', 'RENT', 'LAND', 'BANK', 'SALE', 'PURCHASE'].includes(word)) {
    return word;
  }

  let out = '';
  let i = 0;
  let lastWasConsonant = false;

  while (i < clean.length) {
    // Word-final silent 'e' after consonant (e.g. "store", "rice", "pipe")
    if (i === clean.length - 1 && clean[i] === 'e' && lastWasConsonant && clean.length > 2) {
      out += table.virama;
      break;
    }

    const v = readVowelToken(clean, i);
    if (v) {
      if (lastWasConsonant) {
        out += table.matras[v.key] ?? '';
        lastWasConsonant = false;
      } else {
        out += table.indVowels[v.key] ?? '';
      }
      i += v.len;
      continue;
    }

    const c = readConsonantToken(clean, i);
    if (c) {
      if (lastWasConsonant) {
        // Nasal 'n'/'m' before another consonant -> anusvara for natural Indian spelling
        if ((out.endsWith(table.consonants.n) || out.endsWith(table.consonants.m)) && c.key !== 'n' && c.key !== 'm') {
          out = out.slice(0, -1) + table.anusvara;
        } else {
          out += table.virama;
        }
      }
      out += table.consonants[c.key] ?? c.key;
      lastWasConsonant = c.key !== 'x';
      i += c.len;
      continue;
    }

    if (lastWasConsonant) {
      out += table.virama;
      lastWasConsonant = false;
    }
    out += clean[i];
    i++;
  }

  if (lastWasConsonant) {
    out += table.virama;
  }
  return out || word;
}
