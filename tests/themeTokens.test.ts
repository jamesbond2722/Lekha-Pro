import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  THEMES,
  THEME_ORDER,
  THEME_LABELS,
  DEFAULT_THEME,
  CSS_VARIABLE,
  isThemeId,
  ThemeId,
  ThemePalette
} from '../src/theme/themeTokens';
import { buildFontFamilyStack, isUiDensity } from '../src/theme/applyTheme';
import { contrastRatio, MIN_LARGE_CONTRAST, MIN_TEXT_CONTRAST } from '../src/theme/contrast';

describe('Phase P2: all 5 themes pass WCAG AA contrast (text 4.5:1, charts 3:1)', () => {
  for (const id of THEME_ORDER) {
    const t = THEMES[id];

    it(`${THEME_LABELS[id]}: text, Dr/Cr, info & voucher pills meet 4.5:1 on surface and zebra`, () => {
      const pairs: Array<[string, string, string]> = [
        ['primary text on surface', t.fg, t.surface],
        ['primary text on zebra', t.fg, t.surfaceAlt],
        ['primary text on page', t.fg, t.appBg],
        ['secondary text on surface', t.fgSecondary, t.surface],
        ['secondary text on zebra', t.fgSecondary, t.surfaceAlt],
        ['muted text on surface', t.fgMuted, t.surface],
        ['muted text on page', t.fgMuted, t.appBg],
        ['text on accent', t.onAccent, t.accent],
        ['success on surface', t.success, t.surface],
        ['danger on surface', t.danger, t.surface],
        ['warning on surface', t.warning, t.surface],
        ['info on surface', t.info, t.surface],
        ['debit (Dr) on surface', t.debit, t.surface],
        ['debit (Dr) on zebra', t.debit, t.surfaceAlt],
        ['credit (Cr) on surface', t.credit, t.surface],
        ['credit (Cr) on zebra', t.credit, t.surfaceAlt],
        ['pillSales on surface', t.pillSales, t.surface],
        ['pillPurchase on surface', t.pillPurchase, t.surface],
        ['pillReceipt on surface', t.pillReceipt, t.surface],
        ['pillPayment on surface', t.pillPayment, t.surface],
        ['pillJournal on surface', t.pillJournal, t.surface],
        ['pillContra on surface', t.pillContra, t.surface]
      ];

      for (const [label, foreground, background] of pairs) {
        const ratio = contrastRatio(foreground, background);
        expect(
          ratio,
          `${THEME_LABELS[id]}: ${label} is ${ratio.toFixed(2)}:1 (minimum ${MIN_TEXT_CONTRAST})`
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    });

    it(`${THEME_LABELS[id]}: chart1..chart6 meet 3:1 contrast on surface`, () => {
      const charts: Array<[string, string]> = [
        ['chart1', t.chart1],
        ['chart2', t.chart2],
        ['chart3', t.chart3],
        ['chart4', t.chart4],
        ['chart5', t.chart5],
        ['chart6', t.chart6]
      ];
      for (const [label, colour] of charts) {
        const ratio = contrastRatio(colour, t.surface);
        expect(
          ratio,
          `${THEME_LABELS[id]}: ${label} is ${ratio.toFixed(2)}:1 (minimum ${MIN_LARGE_CONTRAST})`
        ).toBeGreaterThanOrEqual(MIN_LARGE_CONTRAST);
      }
    });
  }

  it('validates theme IDs, density values, and Noto Indic font stack', () => {
    expect(isThemeId(DEFAULT_THEME)).toBe(true);
    expect(isThemeId('blue')).toBe(false);
    expect(isUiDensity('comfortable')).toBe(true);
    expect(isUiDensity('compact')).toBe(true);
    expect(isUiDensity('huge')).toBe(false);
    expect(buildFontFamilyStack('kn', 'modern')).toContain('Noto Sans Kannada');
    expect(buildFontFamilyStack('kn', 'classic')).toContain('Noto Serif Kannada');
    expect(buildFontFamilyStack('hi', 'modern')).toContain('Noto Sans Devanagari');
  });
});

describe('Phase P2: themes.css stays in exact sync with themeTokens.ts', () => {
  const css = readFileSync(join(process.cwd(), 'src/theme/themes.css'), 'utf8');

  function blockFor(id: ThemeId): string {
    const marker = `[data-theme='${id}']`;
    const start = css.indexOf(marker);
    expect(start, `themes.css has no block for ${id}`).toBeGreaterThanOrEqual(0);
    const open = css.indexOf('{', start);
    const close = css.indexOf('}', open);
    return css.slice(open + 1, close).toLowerCase();
  }

  for (const id of THEME_ORDER) {
    it(`${id}: all ${Object.keys(CSS_VARIABLE).length} tokens are present`, () => {
      const block = blockFor(id);
      for (const key of Object.keys(CSS_VARIABLE) as Array<keyof ThemePalette>) {
        const value = THEMES[id][key].toLowerCase();
        expect(block, `${id} is missing ${CSS_VARIABLE[key]}: ${value}`).toContain(
          `${CSS_VARIABLE[key]}: ${value};`
        );
      }
    });
  }
});
