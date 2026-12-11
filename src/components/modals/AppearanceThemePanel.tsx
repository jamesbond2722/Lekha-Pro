import React, { useEffect, useRef, useState } from 'react';
import { Palette, Type, Check, Rows3 } from 'lucide-react';
import { THEMES, THEME_LABELS, THEME_ORDER, ThemeId } from '../../theme/themeTokens';
import {
  currentDensity,
  currentTheme,
  TEXT_SIZES,
  TextSizeName,
  UiDensity
} from '../../theme/applyTheme';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import {
  loadAppearanceSettings,
  saveDensitySetting,
  saveTextSizeSetting,
  saveThemeSetting,
  TEXT_SIZE_LABELS
} from '../../services/appSettingsService';
import { useTranslation } from '../../i18n/LanguageContext';

const SIZE_LIST: TextSizeName[] = ['small', 'normal', 'large', 'extraLarge'];
const DENSITY_OPTIONS: Array<{ id: UiDensity; label: string; hint: string }> = [
  { id: 'comfortable', label: 'Comfortable', hint: 'Balanced row height for daily reading' },
  { id: 'compact', label: 'Compact', hint: 'Fits more ledger & Day Book rows on screen' }
];

const THEME_DESCRIPTIONS: Record<ThemeId, string> = {
  'ledger-light': 'Clean white & blue (Default)',
  paper: 'Warm cream ledger paper',
  midnight: 'Deep navy night mode',
  graphite: 'Neutral dark slate',
  'high-contrast': 'Maximum legibility'
};

export const AppearanceThemePanel: React.FC = () => {
  const { tr } = useTranslation();
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>(() => currentTheme());
  const [selectedSize, setSelectedSize] = useState<TextSizeName>('normal');
  const [selectedDensity, setSelectedDensity] = useState<UiDensity>(() => currentDensity());
  const panelRef = useRef<HTMLDivElement>(null);
  const { handleKeyDown } = useConfigKeyNavigation({ containerRef: panelRef, enabled: true });

  useEffect(() => {
    loadAppearanceSettings()
      .then((s) => {
        setSelectedTheme(s.theme);
        setSelectedSize(s.textSize);
        setSelectedDensity(s.density);
      })
      .catch(() => undefined);
  }, []);

  const handleThemePick = async (theme: ThemeId) => {
    setSelectedTheme(theme);
    await saveThemeSetting(theme);
  };

  const handleSizePick = async (size: TextSizeName) => {
    setSelectedSize(size);
    await saveTextSizeSetting(size);
  };

  const handleDensityPick = async (density: UiDensity) => {
    setSelectedDensity(density);
    await saveDensitySetting(density);
  };

  return (
    <div ref={panelRef} onKeyDown={handleKeyDown} className="space-y-6">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <Palette className="w-4 h-4 text-accent" />
            <span>{tr('Colour theme')}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded bg-debit-soft text-debit font-semibold tabular-nums">
              ₹12,500.00 Dr
            </span>
            <span className="px-2 py-0.5 rounded bg-credit-soft text-credit font-semibold tabular-nums">
              ₹12,500.00 Cr
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {THEME_ORDER.map((id) => {
            const palette = THEMES[id];
            const active = selectedTheme === id;
            return (
              <button
                key={id}
                type="button"
                data-config-row="true"
                onClick={() => handleThemePick(id)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition ${
                  active
                    ? 'border-accent bg-app ring-1 ring-accent'
                    : 'border-line bg-surface hover:bg-app'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-7 h-7 rounded-md border shrink-0 flex items-center justify-center shadow-sm"
                    style={{
                      backgroundColor: palette.surface,
                      borderColor: palette.line
                    }}
                  >
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: palette.accent }}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-fg truncate">
                      {THEME_LABELS[id]}
                    </div>
                    <div className="text-xs text-fg-muted truncate">
                      {THEME_DESCRIPTIONS[id]}
                    </div>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-accent shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <Type className="w-4 h-4 text-accent" />
            <span>{tr('Text size')}</span>
          </div>
          <span className="text-xs text-fg-muted">
            Shortcuts: Ctrl+Plus / Ctrl+Minus
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SIZE_LIST.map((size) => {
            const active = selectedSize === size;
            return (
              <button
                key={size}
                type="button"
                data-config-row="true"
                onClick={() => handleSizePick(size)}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition ${
                  active
                    ? 'bg-accent text-accent-fg border-accent font-semibold'
                    : 'bg-app text-fg border-line hover:border-accent'
                }`}
              >
                <div>{TEXT_SIZE_LABELS[size]}</div>
                <div className="text-xs opacity-75">{TEXT_SIZES[size]}px</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          <Rows3 className="w-4 h-4 text-accent" />
          <span>{tr('Table row density')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {DENSITY_OPTIONS.map((opt) => {
            const active = selectedDensity === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-config-row="true"
                onClick={() => handleDensityPick(opt.id)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition ${
                  active
                    ? 'border-accent bg-app ring-1 ring-accent'
                    : 'border-line bg-surface hover:bg-app'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-fg">{tr(opt.label)}</div>
                  <div className="text-xs text-fg-muted">{tr(opt.hint)}</div>
                </div>
                {active && <Check className="w-4 h-4 text-accent shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
