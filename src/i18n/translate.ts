import { EN_TERMS, HI_TERMS, KN_TERMS } from './dictionaries/enKnHi';
import { REGIONAL_DICTIONARIES } from './dictionaries/regionalLanguages';
import { SCREEN_EN_TERMS, SCREEN_HI_TERMS, SCREEN_KN_TERMS } from './dictionaries/screenEnKnHi';
import { SCREEN_REGIONAL } from './dictionaries/screenRegional';
import { translatePhrase } from './phraseTranslator';
import type { AppLanguage, CoreTranslationKey, LanguageDisplayMode, ScreenTranslationKey, TranslationKey } from './types';

function lookupTerm(key: TranslationKey, lang: AppLanguage): string {
  if (key in EN_TERMS) {
    const k = key as CoreTranslationKey;
    if (lang === 'kn') return KN_TERMS[k] || EN_TERMS[k];
    if (lang === 'hi') return HI_TERMS[k] || EN_TERMS[k];
    if (lang === 'en') return EN_TERMS[k];
    return REGIONAL_DICTIONARIES[lang]?.[k] || translatePhrase(EN_TERMS[k], lang, 'script') || EN_TERMS[k];
  }
  const sk = key as ScreenTranslationKey;
  if (lang === 'kn') return SCREEN_KN_TERMS[sk] || SCREEN_EN_TERMS[sk];
  if (lang === 'hi') return SCREEN_HI_TERMS[sk] || SCREEN_EN_TERMS[sk];
  if (lang === 'en') return SCREEN_EN_TERMS[sk];
  const regVal = SCREEN_REGIONAL[lang]?.[sk];
  if (regVal && regVal !== SCREEN_EN_TERMS[sk]) return regVal;
  return translatePhrase(SCREEN_EN_TERMS[sk], lang, 'script') || SCREEN_EN_TERMS[sk];
}

export function translateTerm(
  key: TranslationKey,
  lang: AppLanguage = 'en',
  mode: LanguageDisplayMode = 'script'
): string {
  const english = lookupTerm(key, 'en');
  if (lang === 'en' || mode === 'english') return english;

  const localized = lookupTerm(key, lang) || english;
  if (mode === 'bilingual' && localized !== english) {
    return `${localized} · ${english}`;
  }
  return localized;
}
