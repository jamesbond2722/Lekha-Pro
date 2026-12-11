import { parseSpokenAmount, type Language, type ParsedSpokenAmount } from './index';

/**
 * Normalizes Indian spoken number phrasing (Indian comma grouping "1,25,000",
 * "2 lakh 50 thousand", "paanch hazaar", "dhai hazaar", "dedh lakh", "5k", "1.5 lakh")
 * before delegating to parseSpokenAmount so amounts are always integer paise.
 */
export function normalizeIndianNumberText(raw: string): string {
  let s = String(raw || '').trim();
  // Strip Indian/Western thousands commas inside digits: "1,25,000.50" -> "125000.50"
  s = s.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  // Normalize common Hindi/Hinglish spelling variants
  s = s
    .replace(/\bpanch\b/gi, 'paanch')
    .replace(/\bpaach\b/gi, 'paanch')
    .replace(/\bhajar\b/gi, 'hazaar')
    .replace(/\bhajaar\b/gi, 'hazaar')
    .replace(/\bdhaai\b/gi, 'dhai')
    .replace(/\bdeadh\b/gi, 'dedh')
    .replace(/\blacs?\b/gi, 'lakh')
    .replace(/\blakhs\b/gi, 'lakh')
    .replace(/\bcrores\b/gi, 'crore')
    .replace(/\bkarod\b/gi, 'crore');
  return s;
}

export function parseIndianSpokenAmount(text: string, opts: { language?: Language } = {}): ParsedSpokenAmount {
  const normalized = normalizeIndianNumberText(text);
  // Handle pure numeric strings like "125000" or "1250.50" cleanly
  const pureNum = normalized.replace(/^(?:rs\.?|inr|rupees|rupaye)\s*/i, '').replace(/\s*(?:rs\.?|inr|rupees|rupaye|only)$/i, '').trim();
  if (/^\d+(?:\.\d{1,2})?$/.test(pureNum)) {
    const [whole, frac = ''] = pureNum.split('.');
    const paise = parseInt(whole, 10) * 100 + parseInt(frac.padEnd(2, '0'), 10);
    return { paise, alternatives: [], language: opts.language ?? 'en', issues: [], lowConfidence: false };
  }
  return parseSpokenAmount(normalized, opts);
}
