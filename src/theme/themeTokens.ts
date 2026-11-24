/**
 * The five colour themes, as data.
 *
 * This file is the source of truth: `src/theme/themes.css` must contain exactly
 * these values (a test fails if the two drift apart), and the contrast test reads
 * these same values to prove every theme is readable.
 *
 * Tokens follow the Design D3.2 table in docs/MASTER_PROMPT.md. Change a value
 * here first, then the matching line in themes.css.
 */
export type ThemeId = 'ledger-light' | 'paper' | 'midnight' | 'graphite' | 'high-contrast';

export interface ThemePalette {
  /** Page behind the cards. */
  appBg: string;
  /** Cards, tables, panels. */
  surface: string;
  /** Primary text. */
  fg: string;
  /** Supporting text (labels, hints). */
  fgSecondary: string;
  /** Quiet text (units, captions). */
  fgMuted: string;
  /** The one accent colour: buttons, focus, active tab. */
  accent: string;
  /** Text drawn on top of the accent colour. */
  onAccent: string;
  /** Thin borders and table separators. */
  line: string;
  /** Good numbers, profit, credit. */
  success: string;
  /** Bad numbers, loss, errors. */
  danger: string;
  /** Warnings and due dates. */
  warning: string;
}

/** CSS custom-property name for each token. Keep in step with themes.css. */
export const CSS_VARIABLE: Record<keyof ThemePalette, string> = {
  appBg: '--app-bg',
  surface: '--surface',
  fg: '--fg',
  fgSecondary: '--fg-secondary',
  fgMuted: '--fg-muted',
  accent: '--accent',
  onAccent: '--on-accent',
  line: '--line',
  success: '--success',
  danger: '--danger',
  warning: '--warning'
};

export const THEMES: Record<ThemeId, ThemePalette> = {
  'ledger-light': {
    appBg: '#F3F5F8',
    surface: '#FFFFFF',
    fg: '#17202B',
    fgSecondary: '#455064',
    fgMuted: '#5F6B7C',
    accent: '#1D4ED8',
    onAccent: '#FFFFFF',
    line: '#D3DAE4',
    success: '#0F7A3E',
    danger: '#B42318',
    warning: '#8A5300'
  },
  paper: {
    appBg: '#F5F1E8',
    surface: '#FFFCF5',
    fg: '#2A241B',
    fgSecondary: '#52483A',
    fgMuted: '#6B5F4E',
    accent: '#8A4B0F',
    onAccent: '#FFFFFF',
    line: '#DDD3BF',
    success: '#1E6B3A',
    danger: '#A12A1A',
    warning: '#7A4A00'
  },
  midnight: {
    appBg: '#0E1621',
    surface: '#152231',
    fg: '#E8EEF6',
    fgSecondary: '#B4C0CF',
    fgMuted: '#93A1B3',
    accent: '#E0A526',
    onAccent: '#16110A',
    line: '#2A3A4D',
    success: '#4BC17B',
    danger: '#F47A6C',
    warning: '#E6B450'
  },
  graphite: {
    appBg: '#161718',
    surface: '#1F2123',
    fg: '#ECEDEE',
    fgSecondary: '#BDC1C6',
    fgMuted: '#9AA0A6',
    accent: '#6AA8FF',
    onAccent: '#0B1220',
    line: '#33373B',
    success: '#58C68A',
    danger: '#FF8A80',
    warning: '#F2C45A'
  },
  'high-contrast': {
    appBg: '#000000',
    surface: '#0A0A0A',
    fg: '#FFFFFF',
    fgSecondary: '#F0F0F0',
    fgMuted: '#D9D9D9',
    accent: '#FFD400',
    onAccent: '#000000',
    line: '#FFFFFF',
    success: '#4DFF88',
    danger: '#FF6B6B',
    warning: '#FFD400'
  }
};

export const THEME_ORDER: ThemeId[] = [
  'ledger-light',
  'paper',
  'midnight',
  'graphite',
  'high-contrast'
];

export const THEME_LABELS: Record<ThemeId, string> = {
  'ledger-light': 'Ledger Light',
  paper: 'Paper',
  midnight: 'Midnight',
  graphite: 'Graphite',
  'high-contrast': 'High Contrast'
};

/**
 * Midnight is the default only while screens are still being converted to
 * tokens: it is the closest to the current navy look, so the app does not show
 * a half-light, half-dark screen. This becomes 'ledger-light' when the last
 * screen stops using raw colours (end of task U1).
 */
export const DEFAULT_THEME: ThemeId = 'midnight';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_ORDER as string[]).includes(value);
}
