import { DEFAULT_THEME, isThemeId, ThemeId } from './themeTokens';

/**
 * Put a theme on the document. Safe to call before React renders, which is why
 * main.tsx calls it first: the window never flashes the wrong colours.
 */
export function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = isThemeId(theme) ? theme : DEFAULT_THEME;
}

/** The five text sizes from Design D3.4. 16px is normal. */
export const TEXT_SIZES = {
  small: 15,
  normal: 16,
  large: 18,
  extraLarge: 20
} as const;

export type TextSizeName = keyof typeof TEXT_SIZES;

/**
 * Text size is one number on the root element; every rem-based size follows it.
 * Values outside 13 to 20 are clamped rather than trusted.
 */
export function applyTextSize(size: number | TextSizeName): void {
  if (typeof document === 'undefined') return;
  const px = typeof size === 'string' ? TEXT_SIZES[size] : size;
  const safe = Math.min(20, Math.max(13, Math.round(px)));
  document.documentElement.style.setProperty('--ui-font-size', `${safe}px`);
}

/** Read the theme currently on the document (used by the Appearance menu later). */
export function currentTheme(): ThemeId {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  const value = document.documentElement.dataset.theme;
  return isThemeId(value) ? value : DEFAULT_THEME;
}
