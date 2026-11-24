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
import { contrastRatio, MIN_TEXT_CONTRAST } from '../src/theme/contrast';

describe('themes are readable', () => {
  for (const id of THEME_ORDER) {
    const t = THEMES[id];

    it(`${THEME_LABELS[id]}: every text colour is at least 4.5:1`, () => {
      const pairs: Array<[string, string, string]> = [
        ['primary text on surface', t.fg, t.surface],
        ['primary text on page', t.fg, t.appBg],
        ['secondary text on surface', t.fgSecondary, t.surface],
        ['secondary text on page', t.fgSecondary, t.appBg],
        ['muted text on surface', t.fgMuted, t.surface],
        ['muted text on page', t.fgMuted, t.appBg],
        ['text on the accent colour', t.onAccent, t.accent],
        ['profit colour on surface', t.success, t.surface],
        ['loss colour on surface', t.danger, t.surface],
        ['warning colour on surface', t.warning, t.surface]
      ];

      for (const [label, foreground, background] of pairs) {
        const ratio = contrastRatio(foreground, background);
        expect(
          ratio,
          `${THEME_LABELS[id]}: ${label} is ${ratio.toFixed(2)}:1 (minimum ${MIN_TEXT_CONTRAST})`
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    });
  }

  it('every theme has a label and the default exists', () => {
    for (const id of THEME_ORDER) {
      expect(THEME_LABELS[id].length).toBeGreaterThan(2);
    }
    expect(isThemeId(DEFAULT_THEME)).toBe(true);
  });

  it('refuses a theme name that does not exist', () => {
    expect(isThemeId('blue')).toBe(false);
    expect(isThemeId(undefined)).toBe(false);
    expect(isThemeId(42)).toBe(false);
  });
});

describe('the CSS file matches the token file', () => {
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
    it(`${id}: all eleven values are present`, () => {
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
