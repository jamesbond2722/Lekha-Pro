import { DEFAULT_THEME, isThemeId, ThemeId } from './themeTokens';
import {
  AppLanguage,
  FontStylePreset,
  isAppLanguage,
  isFontStylePreset,
  LANGUAGE_OPTIONS
} from '../i18n/types';

export type UiDensity = 'comfortable' | 'compact';

export function isUiDensity(value: unknown): value is UiDensity {
  return value === 'comfortable' || value === 'compact';
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = isThemeId(theme) ? theme : DEFAULT_THEME;
}

export function applyDensity(density: UiDensity): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.density = isUiDensity(density) ? density : 'comfortable';
}

export function currentDensity(): UiDensity {
  if (typeof document === 'undefined') return 'comfortable';
  const val = document.documentElement.dataset.density;
  return isUiDensity(val) ? val : 'comfortable';
}

/** Text size presets; 15px is the P2 base UI size. */
export const TEXT_SIZES = {
  small: 14,
  normal: 15,
  large: 17,
  extraLarge: 20
} as const;

export type TextSizeName = keyof typeof TEXT_SIZES;

export function applyTextSize(size: number | TextSizeName): void {
  if (typeof document === 'undefined') return;
  const px = typeof size === 'string' ? TEXT_SIZES[size] : size;
  const safe = Math.min(20, Math.max(13, Math.round(px)));
  document.documentElement.style.setProperty('--ui-font-size', `${safe}px`);
}

export function currentTheme(): ThemeId {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  const value = document.documentElement.dataset.theme;
  return isThemeId(value) ? value : DEFAULT_THEME;
}

const DEFAULT_FALLBACK_STACK =
  '"Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Malayalam", "Noto Sans Gujarati", "Noto Sans Bengali", "Anek Kannada Variable", "Anek Devanagari Variable", "Nirmala Text", "Nirmala UI", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif';

export function buildFontFamilyStack(language: AppLanguage, fontStyle: FontStylePreset): string {
  const safeLang = isAppLanguage(language) ? language : 'en';
  const safeStyle = isFontStylePreset(fontStyle) ? fontStyle : 'classic';
  const info = LANGUAGE_OPTIONS.find((l) => l.code === safeLang);
  if (!info || safeLang === 'en') {
    return `"Inter Variable", ${DEFAULT_FALLBACK_STACK}`;
  }
  const regionalFont = safeStyle === 'classic' && info.classicFont ? info.classicFont : info.primaryFont;
  // Inter first for crisp Latin/tabular-nums digits, followed by bundled Noto / regional script face
  return `"Inter Variable", ${regionalFont}, ${DEFAULT_FALLBACK_STACK}`;
}

export function applyLanguageTypography(
  language: AppLanguage,
  fontStyle: FontStylePreset = 'classic'
): void {
  if (typeof document === 'undefined') return;
  const safeLang = isAppLanguage(language) ? language : 'en';
  const safeStyle = isFontStylePreset(fontStyle) ? fontStyle : 'classic';
  document.documentElement.lang = safeLang;
  document.documentElement.dataset.lang = safeLang;
  document.documentElement.dataset.fontStyle = safeStyle;
  document.documentElement.style.setProperty('--ui-font-family', buildFontFamilyStack(safeLang, safeStyle));
}
