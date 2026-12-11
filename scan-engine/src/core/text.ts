// src/core/text.ts
// Text clean-up helpers. Pure, deterministic, no libraries.

const LEGAL_WORDS = new Set(['pvt', 'private', 'ltd', 'limited', 'llp', 'and', 'the', 'messrs']);

/** Map a code point to an ASCII digit when it is a digit of another script, else -1. */
function asciiDigitOf(cp: number): number {
  if (cp >= 0x0660 && cp <= 0x0669) return cp - 0x0660; // Arabic-Indic
  if (cp >= 0x06f0 && cp <= 0x06f9) return cp - 0x06f0; // Extended Arabic-Indic
  if (cp >= 0x0966 && cp <= 0x096f) return cp - 0x0966; // Devanagari
  if (cp >= 0x0ce6 && cp <= 0x0cef) return cp - 0x0ce6; // Kannada
  if (cp >= 0xff10 && cp <= 0xff19) return cp - 0xff10; // Fullwidth
  return -1;
}

function isZeroWidth(cp: number): boolean {
  return cp === 0x200b || cp === 0x200c || cp === 0x200d || cp === 0xfeff || cp === 0x2060 || cp === 0x00ad;
}

function isSpaceLike(cp: number): boolean {
  return cp === 0x00a0 || (cp >= 0x2000 && cp <= 0x200a) || cp === 0x202f || cp === 0x205f ||
    cp === 0x3000 || cp === 0x09 || cp === 0x0a || cp === 0x0d || cp === 0x0b || cp === 0x0c;
}

/** Unicode digits to ASCII, fancy quotes to plain, odd spaces to one space, zero-width removed. */
export function normalizeText(s: string): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0) as number;
    if (isZeroWidth(cp)) continue;
    const d = asciiDigitOf(cp);
    if (d >= 0) { out += String(d); continue; }
    if (isSpaceLike(cp)) { out += ' '; continue; }
    if (cp === 0x2018 || cp === 0x2019 || cp === 0x201a || cp === 0x2032) { out += "'"; continue; }
    if (cp === 0x201c || cp === 0x201d || cp === 0x201e || cp === 0x2033) { out += '"'; continue; }
    out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Lower-case words made of letters, marks and digits. Everything else is a separator. */
export function tokenize(s: string): string[] {
  const parts = normalizeText(s).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u);
  const out: string[] = [];
  for (const p of parts) if (p !== '') out.push(p);
  return out;
}

export interface CompanyNameParts { name: string; removed: string[] }

/** Normalised company name plus the legal words that were removed (kept separately). */
export function normalizeCompanyNameParts(s: string): CompanyNameParts {
  let t = normalizeText(s).toLowerCase();
  const removed: string[] = [];
  // 'm/s' is a prefix word, not part of the name. Keep it from becoming tokens 'm' and 's'.
  const msRe = /(^|[^\p{L}\p{N}])m\/s(?![\p{L}\p{N}])/gu;
  if (msRe.test(t)) removed.push('m/s');
  t = t.replace(msRe, '$1 ');
  t = t.split('&').join(' and ');
  const kept: string[] = [];
  for (const tok of tokenize(t)) {
    if (LEGAL_WORDS.has(tok)) removed.push(tok); else kept.push(tok);
  }
  return { name: kept.join(' '), removed };
}

export function normalizeCompanyName(s: string): string {
  return normalizeCompanyNameParts(s).name;
}

/** 'Invoice No. :-' -> 'invoice no'. */
export function stripLabelPunctuation(s: string): string {
  return tokenize(s).join(' ');
}
