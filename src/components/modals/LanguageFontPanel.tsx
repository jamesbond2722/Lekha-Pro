import React, { useRef } from 'react';
import { Check, Languages, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import {
  AppLanguage,
  FontStylePreset,
  LANGUAGE_OPTIONS,
  LanguageDisplayMode,
  MasterLanguageMode
} from '../../i18n/types';
import { buildFontFamilyStack } from '../../theme/applyTheme';

const MASTER_MODES: Array<{ id: MasterLanguageMode; title: string; subtitle: string }> = [
  { id: 'match_ui', title: 'Match App Language', subtitle: 'All Ledgers, Groups & Items in selected script' },
  { id: 'english', title: 'Keep Ledgers in English', subtitle: 'Menus in regional language, all Ledgers stay English' },
  { id: 'bilingual', title: 'Both Languages', subtitle: 'Regional name + English side by side' }
];

const DISPLAY_MODES: Array<{ id: LanguageDisplayMode; title: string; subtitle: string }> = [
  { id: 'script', title: 'Local Script', subtitle: 'Curated Indian accounting terms' },
  { id: 'bilingual', title: 'Bilingual (Recommended)', subtitle: 'Local script + English term side by side' },
  { id: 'english', title: 'English Only', subtitle: 'Standard English terms' }
];

const FONT_PRESETS: Array<{ id: FontStylePreset; title: string; subtitle: string }> = [
  {
    id: 'classic',
    title: 'Classic Book Print (Recommended)',
    subtitle: 'Authentic printed ledger typography across regular & bold text (Tiro Kannada / regional print faces)'
  },
  {
    id: 'modern',
    title: 'Windows Native UI',
    subtitle: 'Clean Windows system font (Nirmala Text)'
  }
];

export const LanguageFontPanel: React.FC = () => {
  const { language, displayMode, masterLanguageMode, fontStyle, t, tr, tm, setLanguagePrefs } = useLanguage();
  const activeInfo = LANGUAGE_OPTIONS.find((l) => l.code === language) || LANGUAGE_OPTIONS[0];
  const panelRef = useRef<HTMLDivElement>(null);
  const { handleKeyDown } = useConfigKeyNavigation({ containerRef: panelRef, enabled: true });

  const handleLang = (code: AppLanguage) => {
    void setLanguagePrefs({ language: code });
  };

  return (
    <div ref={panelRef} onKeyDown={handleKeyDown} className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <Languages className="w-4 h-4 text-accent" />
            <span>Language &amp; Offline Designer Typography</span>
          </div>
          <span className="text-xs text-fg-muted">100% Offline</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {LANGUAGE_OPTIONS.map((item) => {
            const active = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                data-config-row="true"
                onClick={() => handleLang(item.code)}
                className={`p-2.5 rounded-lg border text-left transition flex items-start justify-between gap-2 ${
                  active
                    ? 'border-accent bg-accent-soft/40 ring-1 ring-accent'
                    : 'border-line bg-app hover:border-accent/60'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className="text-sm font-bold text-fg truncate"
                    style={{ fontFamily: buildFontFamilyStack(item.code, fontStyle) }}
                  >
                    {item.nativeName}
                  </div>
                  <div className="text-xs text-fg-muted truncate">
                    {item.name} • {(fontStyle === 'classic' && item.classicFontLabel ? item.classicFontLabel : item.fontLabel).replace(' Variable', '')}
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {language !== 'en' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-fg-secondary">Terminology Style</div>
            <div className="space-y-1.5">
              {DISPLAY_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-config-row="true"
                  onClick={() => void setLanguagePrefs({ displayMode: m.id })}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${
                    displayMode === m.id
                      ? 'border-accent bg-accent text-accent-fg font-semibold'
                      : 'border-line bg-app text-fg hover:border-accent/60'
                  }`}
                >
                  <div>{m.title}</div>
                  <div className={`text-[11px] ${displayMode === m.id ? 'opacity-85' : 'text-fg-muted'}`}>
                    {m.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-fg-secondary">{tr('Bundled Font Craft')}</div>
            <div className="space-y-1.5">
              {FONT_PRESETS.map((fp) => (
                <button
                  key={fp.id}
                  type="button"
                  data-config-row="true"
                  onClick={() => void setLanguagePrefs({ fontStyle: fp.id })}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${
                    fontStyle === fp.id
                      ? 'border-accent bg-accent text-accent-fg font-semibold'
                      : 'border-line bg-app text-fg hover:border-accent/60'
                  }`}
                >
                  <div>{fp.title}</div>
                  <div className={`text-[11px] ${fontStyle === fp.id ? 'opacity-85' : 'text-fg-muted'}`}>
                    {fp.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <div className="text-xs font-semibold text-fg-secondary">
              {tr('Ledgers, Groups & Stock Items Language')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {MASTER_MODES.map((mm) => (
                <button
                  key={mm.id}
                  type="button"
                  data-config-row="true"
                  onClick={() => void setLanguagePrefs({ masterLanguageMode: mm.id })}
                  className={`text-left px-3 py-2 rounded-lg border text-xs transition ${
                    masterLanguageMode === mm.id
                      ? 'border-accent bg-accent text-accent-fg font-semibold'
                      : 'border-line bg-app text-fg hover:border-accent/60'
                  }`}
                >
                  <div>{tr(mm.title)}</div>
                  <div className={`text-[11px] ${masterLanguageMode === mm.id ? 'opacity-85' : 'text-fg-muted'}`}>
                    {tr(mm.subtitle)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Preview */}
      <div
        className="rounded-xl border border-line bg-app p-3.5 space-y-2"
        style={{ fontFamily: buildFontFamilyStack(language, fontStyle) }}
      >
        <div className="flex items-center justify-between text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-accent">
            <Sparkles className="w-3.5 h-3.5" />
            Live Typography Preview ({activeInfo.nativeName})
          </span>
          <span>Font: {fontStyle === 'classic' && activeInfo.classicFontLabel ? activeInfo.classicFontLabel : activeInfo.fontLabel}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded-lg bg-surface border border-line">
            <div className="text-fg-muted text-[11px]">{t('gatewayTitle')}</div>
            <div className="font-bold text-fg text-sm mt-0.5">{t('navBalanceSheet')}</div>
            <div className="text-[11px] text-accent mt-1">
              {tm('Sundry Debtors')} · {tm('Cash')} · {tm('Kaveri Agencies')}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-surface border border-line">
            <div className="text-fg-muted text-[11px]">{t('invTaxInvoice')}</div>
            <div className="font-bold text-fg text-sm mt-0.5 tabular-nums">
              {t('invGrandTotal')}: ₹ 1,25,450.00
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
