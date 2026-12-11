import { PHRASE_DICTIONARIES } from './phrases';
import type { AppLanguage, LanguageDisplayMode } from './types';

function substituteVars(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

/**
 * Look up an English UI phrase in the active regional dictionary.
 * Automatically preserves surrounding whitespace, trailing ':', '*', or '...'
 * so base phrase entries work cleanly across field labels and buttons.
 */
function lookupRawPhrase(text: string, dict: Record<string, string>): string | undefined {
  if (dict[text]) return dict[text];
  const trimmed = text.trim();
  if (dict[trimmed]) return dict[trimmed];

  // Strip trailing '*', ':', '...' safely and preserve them
  const suffixMatch = trimmed.match(/^(.*?)(\s*(?::|\.\.\.|…|\*|\([A-Za-z0-9+/ -]+\)))$/);
  if (suffixMatch) {
    const base = suffixMatch[1].trim();
    const suffix = suffixMatch[2];
    if (base && dict[base]) {
      return `${dict[base]}${suffix}`;
    }
  }
  return undefined;
}

export function translatePhrase(
  englishText: string,
  lang: AppLanguage = 'en',
  mode: LanguageDisplayMode = 'script',
  vars?: Record<string, string | number>,
  allowBilingual = false
): string {
  const formatted = substituteVars(englishText, vars);
  if (lang === 'en' || mode === 'english') return formatted;

  const dict = PHRASE_DICTIONARIES[lang];
  if (!dict) return formatted;

  const translated = lookupRawPhrase(formatted, dict) ?? lookupRawPhrase(englishText, dict);
  if (!translated) return formatted;

  const resolved = substituteVars(translated, vars);
  if (allowBilingual && mode === 'bilingual' && resolved !== formatted) {
    return `${resolved} · ${formatted}`;
  }
  return resolved;
}
