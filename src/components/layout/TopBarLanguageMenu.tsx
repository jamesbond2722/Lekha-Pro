import React, { useEffect, useRef, useState } from 'react';
import { Languages, Check } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { LANGUAGE_OPTIONS } from '../../i18n/types';
import { buildFontFamilyStack } from '../../theme/applyTheme';

export const TopBarLanguageMenu: React.FC<{ onOpenFullSettings: () => void }> = ({
  onOpenFullSettings
}) => {
  const { language, displayMode, masterLanguageMode, fontStyle, setLanguagePrefs, tr } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const activeOpt = LANGUAGE_OPTIONS.find((l) => l.code === language) || LANGUAGE_OPTIONS[0];

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Switch accounting language (English, ಕನ್ನಡ, हिन्दी...)"
        className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-app hover:border-accent border border-line text-xs font-medium text-fg transition"
      >
        <Languages className="w-3.5 h-3.5 text-accent" />
        <span className="hidden sm:inline" style={{ fontFamily: buildFontFamilyStack(language, fontStyle) }}>
          {activeOpt.nativeName}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Language selector"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className="absolute right-0 top-full mt-1 w-64 max-h-[calc(100vh-5.5rem)] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl z-50 p-2.5 space-y-2 text-fg"
        >
          <div className="px-1.5 text-[11px] font-semibold text-fg-muted uppercase tracking-wider">
            {tr('Accounting Language')}
          </div>
          <div className="max-h-52 overflow-y-auto space-y-0.5">
            {LANGUAGE_OPTIONS.map((item) => {
              const active = item.code === language;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    void setLanguagePrefs({ language: item.code });
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition ${
                    active ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-app text-fg'
                  }`}
                >
                  <span style={{ fontFamily: buildFontFamilyStack(item.code, fontStyle) }}>
                    {item.nativeName}{' '}
                    <span className={active ? 'opacity-80' : 'text-fg-muted'}>({item.name})</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>

          {language !== 'en' && (
            <div className="pt-2 border-t border-line space-y-2">
              <div>
                <div className="px-1 mb-1 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                  {tr('Menus & Labels')}
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => void setLanguagePrefs({ displayMode: 'script' })}
                    className={`flex-1 py-1 rounded text-[11px] font-medium border ${
                      displayMode === 'script'
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-app text-fg-secondary border-line'
                    }`}
                  >
                    {tr('Pure Script')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void setLanguagePrefs({ displayMode: 'bilingual' })}
                    className={`flex-1 py-1 rounded text-[11px] font-medium border ${
                      displayMode === 'bilingual'
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-app text-fg-secondary border-line'
                    }`}
                  >
                    {tr('With English')}
                  </button>
                </div>
              </div>

              <div>
                <div className="px-1 mb-1 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                  {tr('Account & Item Names')}
                </div>
                <div className="flex gap-1">
                  {([
                    ['match_ui', 'Match Language'],
                    ['english', 'English'],
                    ['bilingual', 'Both']
                  ] as const).map(([mId, mLbl]) => (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => void setLanguagePrefs({ masterLanguageMode: mId })}
                      className={`flex-1 py-1 px-1 rounded text-[11px] font-medium border ${
                        masterLanguageMode === mId
                          ? 'bg-accent text-accent-fg border-accent'
                          : 'bg-app text-fg-secondary border-line'
                      }`}
                    >
                      {tr(mLbl)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenFullSettings();
            }}
            className="w-full text-center py-1.5 rounded-lg bg-surface-subtle hover:bg-app text-accent text-xs font-semibold border border-line"
          >
            {tr('Font & Display Options...')}
          </button>
        </div>
      )}
    </div>
  );
};
