import type { AppLanguage, MasterLanguageMode } from './types';
import { findCuratedMasterName } from './masters';
import { HI_COMMERCIAL_WORDS, KN_COMMERCIAL_WORDS } from './phoneticWords';
import { transliterateWordToScript } from './phoneticTransliterator';

const ALREADY_INDIC_RE = /[\u0900-\u0D7F]/;
const CACHE = new Map<string, string>();
const MAX_CACHE_ENTRIES = 6000;

function lookupCommercialWord(word: string, lang: AppLanguage): string | undefined {
  const lower = word.toLowerCase();
  if (lang === 'kn') return KN_COMMERCIAL_WORDS[lower];
  if (lang === 'hi' || lang === 'mr') return HI_COMMERCIAL_WORDS[lower];
  return undefined;
}

function transliterateText(text: string, lang: AppLanguage): string {
  if (!text || ALREADY_INDIC_RE.test(text)) return text;

  // Separate optional numeric/code prefix like "4200. Land" or "4202A. Stack Monitoring"
  const codePrefixMatch = text.match(/^([0-9A-Za-z/-]+\.\s+)(.+)$/);
  if (codePrefixMatch && /^\d/.test(codePrefixMatch[1])) {
    const [, prefix, rest] = codePrefixMatch;
    const curatedRest = findCuratedMasterName(lang, rest);
    if (curatedRest) return `${prefix}${curatedRest}`;
    return `${prefix}${transliterateText(rest, lang)}`;
  }

  // Handle common percentage/rate suffixes cleanly (e.g. "Output CGST @ 9%")
  const rateMatch = text.match(/^(.+?)(\s*[@-]\s*\d+(?:\.\d+)?%?.*)$/);
  if (rateMatch) {
    const [, base, tail] = rateMatch;
    const baseCurated = findCuratedMasterName(lang, base);
    if (baseCurated) return `${baseCurated}${tail}`;
  }

  // Split preserving whitespace & punctuation tokens, translating ASCII words individually
  return text.replace(/[A-Za-z]+(?:\/[A-Za-z]+)?/g, (token) => {
    const lower = token.toLowerCase();
    if (lower === 'a/c') return lookupCommercialWord('a/c', lang) || token;
    if (token.includes('/')) {
      return token
        .split('/')
        .map((part) => lookupCommercialWord(part, lang) || findCuratedMasterName(lang, part) || transliterateWordToScript(part, lang))
        .join('/');
    }
    const wordHit = lookupCommercialWord(token, lang) || findCuratedMasterName(lang, token);
    if (wordHit) return wordHit;
    return transliterateWordToScript(token, lang);
  });
}

/**
 * Resolve a Ledger, Account Group, Stock Item, Godown, or Unit name for display.
 * - Never mutates persisted accounting records; purely controls display & dual search.
 */
export function translateMasterName(
  englishName: string,
  lang: AppLanguage = 'en',
  masterMode: MasterLanguageMode = 'match_ui',
  localOverride?: string | null
): string {
  const raw = englishName || '';
  if (!raw.trim() || lang === 'en' || masterMode === 'english') {
    return raw;
  }

  const trimmedOverride = localOverride?.trim();
  const cacheKey = `${lang}|${masterMode}|${raw}|${trimmedOverride || ''}`;
  const cached = CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  let localName = trimmedOverride;
  if (!localName) {
    localName = findCuratedMasterName(lang, raw) ?? transliterateText(raw, lang);
  }

  let resolved = localName;
  if (masterMode === 'bilingual' && localName && localName !== raw) {
    resolved = `${localName} · ${raw}`;
  }

  if (CACHE.size >= MAX_CACHE_ENTRIES) {
    CACHE.clear();
  }
  CACHE.set(cacheKey, resolved);
  return resolved;
}
