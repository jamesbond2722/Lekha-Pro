/**
 * The five colour themes, as data (Phase P2 expanded semantic palette).
 *
 * Source of truth: `src/theme/themes.css` must contain exactly these values
 * (`tests/themeTokens.test.ts` fails if they drift apart), and WCAG AA contrast
 * is verified on both `surface` and `surfaceAlt` (zebra rows) for all 5 themes.
 *
 * Dr/Cr uses a colour-blind-safe Blue vs Warm Amber/Ochre pair (never red/green
 * alone) and is always accompanied by "Dr" / "Cr" text labels.
 */
export type ThemeId = 'ledger-light' | 'paper' | 'midnight' | 'graphite' | 'high-contrast';

export interface ThemePalette {
  appBg: string;
  surface: string;
  surfaceAlt: string;
  surfaceRaised: string;
  fg: string;
  fgSecondary: string;
  fgMuted: string;
  accent: string;
  onAccent: string;
  line: string;
  lineStrong: string;
  success: string;
  danger: string;
  warning: string;
  info: string;
  debit: string;
  credit: string;
  selection: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
  pillSales: string;
  pillPurchase: string;
  pillReceipt: string;
  pillPayment: string;
  pillJournal: string;
  pillContra: string;
}

/** CSS custom-property name for each token. Keep in step with themes.css. */
export const CSS_VARIABLE: Record<keyof ThemePalette, string> = {
  appBg: '--app-bg',
  surface: '--surface',
  surfaceAlt: '--surface-alt',
  surfaceRaised: '--surface-raised',
  fg: '--fg',
  fgSecondary: '--fg-secondary',
  fgMuted: '--fg-muted',
  accent: '--accent',
  onAccent: '--on-accent',
  line: '--line',
  lineStrong: '--line-strong',
  success: '--success',
  danger: '--danger',
  warning: '--warning',
  info: '--info',
  debit: '--debit',
  credit: '--credit',
  selection: '--selection',
  chart1: '--chart-1',
  chart2: '--chart-2',
  chart3: '--chart-3',
  chart4: '--chart-4',
  chart5: '--chart-5',
  chart6: '--chart-6',
  pillSales: '--pill-sales',
  pillPurchase: '--pill-purchase',
  pillReceipt: '--pill-receipt',
  pillPayment: '--pill-payment',
  pillJournal: '--pill-journal',
  pillContra: '--pill-contra'
};

export const THEMES: Record<ThemeId, ThemePalette> = {
  'ledger-light': {
    appBg: '#F3F5F8',
    surface: '#FFFFFF',
    surfaceAlt: '#F8FAFC',
    surfaceRaised: '#FFFFFF',
    fg: '#17202B',
    fgSecondary: '#455064',
    fgMuted: '#5F6B7C',
    accent: '#1D4ED8',
    onAccent: '#FFFFFF',
    line: '#D3DAE4',
    lineStrong: '#94A3B8',
    success: '#0F7A3E',
    danger: '#B42318',
    warning: '#8A5300',
    info: '#0369A1',
    debit: '#1D4ED8',
    credit: '#9A3412',
    selection: '#DBEAFE',
    chart1: '#1D4ED8',
    chart2: '#C2410C',
    chart3: '#0F766E',
    chart4: '#7C3AED',
    chart5: '#B45309',
    chart6: '#475569',
    pillSales: '#0F7A3E',
    pillPurchase: '#1D4ED8',
    pillReceipt: '#0F766E',
    pillPayment: '#9A3412',
    pillJournal: '#6D28D9',
    pillContra: '#475569'
  },
  paper: {
    appBg: '#F5F1E8',
    surface: '#FFFCF5',
    surfaceAlt: '#F6F0E2',
    surfaceRaised: '#FFFDF9',
    fg: '#2A241B',
    fgSecondary: '#52483A',
    fgMuted: '#6B5F4E',
    accent: '#8A4B0F',
    onAccent: '#FFFFFF',
    line: '#DDD3BF',
    lineStrong: '#A69880',
    success: '#1E6B3A',
    danger: '#A12A1A',
    warning: '#7A4A00',
    info: '#1E5A8A',
    debit: '#1E5A8A',
    credit: '#8A4B0F',
    selection: '#EFE4CE',
    chart1: '#1E5A8A',
    chart2: '#9A4A12',
    chart3: '#1E6B3A',
    chart4: '#6B3FA0',
    chart5: '#8A5A00',
    chart6: '#52483A',
    pillSales: '#1E6B3A',
    pillPurchase: '#1E5A8A',
    pillReceipt: '#0F6B63',
    pillPayment: '#8A4B0F',
    pillJournal: '#6B3FA0',
    pillContra: '#52483A'
  },
  midnight: {
    appBg: '#0E1621',
    surface: '#152231',
    surfaceAlt: '#1A293B',
    surfaceRaised: '#1E3044',
    fg: '#E8EEF6',
    fgSecondary: '#B4C0CF',
    fgMuted: '#93A1B3',
    accent: '#E0A526',
    onAccent: '#16110A',
    line: '#2A3A4D',
    lineStrong: '#4A617A',
    success: '#4BC17B',
    danger: '#F47A6C',
    warning: '#E6B450',
    info: '#5BC0F8',
    debit: '#60B5FF',
    credit: '#F0B24A',
    selection: '#223A54',
    chart1: '#60B5FF',
    chart2: '#F0B24A',
    chart3: '#4BC17B',
    chart4: '#C09BFF',
    chart5: '#F47A6C',
    chart6: '#93A1B3',
    pillSales: '#4BC17B',
    pillPurchase: '#60B5FF',
    pillReceipt: '#4FD1C5',
    pillPayment: '#F0B24A',
    pillJournal: '#C09BFF',
    pillContra: '#B4C0CF'
  },
  graphite: {
    appBg: '#161718',
    surface: '#1F2123',
    surfaceAlt: '#25282B',
    surfaceRaised: '#2A2D31',
    fg: '#ECEDEE',
    fgSecondary: '#BDC1C6',
    fgMuted: '#9AA0A6',
    accent: '#6AA8FF',
    onAccent: '#0B1220',
    line: '#33373B',
    lineStrong: '#565C63',
    success: '#58C68A',
    danger: '#FF8A80',
    warning: '#F2C45A',
    info: '#6CC8F5',
    debit: '#6AA8FF',
    credit: '#F2B857',
    selection: '#2C3A4F',
    chart1: '#6AA8FF',
    chart2: '#F2B857',
    chart3: '#58C68A',
    chart4: '#C4A1FF',
    chart5: '#FF8A80',
    chart6: '#9AA0A6',
    pillSales: '#58C68A',
    pillPurchase: '#6AA8FF',
    pillReceipt: '#56D4C8',
    pillPayment: '#F2B857',
    pillJournal: '#C4A1FF',
    pillContra: '#BDC1C6'
  },
  'high-contrast': {
    appBg: '#000000',
    surface: '#0A0A0A',
    surfaceAlt: '#141414',
    surfaceRaised: '#1A1A1A',
    fg: '#FFFFFF',
    fgSecondary: '#F0F0F0',
    fgMuted: '#D9D9D9',
    accent: '#FFD400',
    onAccent: '#000000',
    line: '#FFFFFF',
    lineStrong: '#FFFFFF',
    success: '#4DFF88',
    danger: '#FF6B6B',
    warning: '#FFD400',
    info: '#5CE1FF',
    debit: '#5CE1FF',
    credit: '#FFD400',
    selection: '#333300',
    chart1: '#5CE1FF',
    chart2: '#FFD400',
    chart3: '#4DFF88',
    chart4: '#E0A8FF',
    chart5: '#FF6B6B',
    chart6: '#D9D9D9',
    pillSales: '#4DFF88',
    pillPurchase: '#5CE1FF',
    pillReceipt: '#66FFE0',
    pillPayment: '#FFD400',
    pillJournal: '#E0A8FF',
    pillContra: '#F0F0F0'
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

export const DEFAULT_THEME: ThemeId = 'ledger-light';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_ORDER as string[]).includes(value);
}
