import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppLanguage, FontStylePreset, LanguageDisplayMode, MasterLanguageMode, TranslationKey } from './types';
import { translateTerm } from './translate';
import { translatePhrase } from './phraseTranslator';
import { translateMasterName } from './masterTranslator';
import { loadAppearanceSettings, saveLanguageSettings } from '../services/appSettingsService';
import { applyLanguageTypography } from '../theme/applyTheme';

interface LanguageContextValue {
  language: AppLanguage;
  displayMode: LanguageDisplayMode;
  masterLanguageMode: MasterLanguageMode;
  fontStyle: FontStylePreset;
  t: (key: TranslationKey) => string;
  tr: (englishText: string, vars?: Record<string, string | number>, allowBilingual?: boolean) => string;
  tm: (masterName: string, localOverride?: string | null) => string;
  setLanguagePrefs: (next: {
    language?: AppLanguage;
    displayMode?: LanguageDisplayMode;
    masterLanguageMode?: MasterLanguageMode;
    fontStyle?: FontStylePreset;
  }) => Promise<void>;
}

const DEFAULT_VALUE: LanguageContextValue = {
  language: 'en',
  displayMode: 'script',
  masterLanguageMode: 'match_ui',
  fontStyle: 'classic',
  t: (key) => translateTerm(key, 'en', 'script'),
  tr: (text, vars) => translatePhrase(text, 'en', 'script', vars),
  tm: (name) => name,
  setLanguagePrefs: async () => {}
};

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_VALUE);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [displayMode, setDisplayMode] = useState<LanguageDisplayMode>('script');
  const [masterLanguageMode, setMasterLanguageMode] = useState<MasterLanguageMode>('match_ui');
  const [fontStyle, setFontStyle] = useState<FontStylePreset>('classic');
  const userTouchedRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadAppearanceSettings()
      .then((s) => {
        if (!active || userTouchedRef.current) return;
        setLanguage(s.language);
        setDisplayMode(s.displayMode);
        setMasterLanguageMode(s.masterLanguageMode);
        setFontStyle(s.fontStyle);
        applyLanguageTypography(s.language, s.fontStyle);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setLanguagePrefs = useCallback(
    async (next: {
      language?: AppLanguage;
      displayMode?: LanguageDisplayMode;
      masterLanguageMode?: MasterLanguageMode;
      fontStyle?: FontStylePreset;
    }) => {
      userTouchedRef.current = true;
      const targetLang = next.language ?? language;
      const targetMode = next.displayMode ?? displayMode;
      const targetMasterMode = next.masterLanguageMode ?? masterLanguageMode;
      const targetFont =
        next.fontStyle ??
        (next.language && next.language !== 'en' && language === 'en' ? 'classic' : fontStyle);
      setLanguage(targetLang);
      setDisplayMode(targetMode);
      setMasterLanguageMode(targetMasterMode);
      setFontStyle(targetFont);
      applyLanguageTypography(targetLang, targetFont);
      await saveLanguageSettings({
        language: targetLang,
        displayMode: targetMode,
        masterLanguageMode: targetMasterMode,
        fontStyle: targetFont
      });
    },
    [language, displayMode, masterLanguageMode, fontStyle]
  );

  const t = useCallback(
    (key: TranslationKey) => translateTerm(key, language, displayMode),
    [language, displayMode]
  );

  const tr = useCallback(
    (englishText: string, vars?: Record<string, string | number>, allowBilingual = false) =>
      translatePhrase(englishText, language, displayMode, vars, allowBilingual),
    [language, displayMode]
  );

  const tm = useCallback(
    (masterName: string, localOverride?: string | null) =>
      translateMasterName(masterName, language, masterLanguageMode, localOverride),
    [language, masterLanguageMode]
  );

  const value = useMemo(
    () => ({ language, displayMode, masterLanguageMode, fontStyle, t, tr, tm, setLanguagePrefs }),
    [language, displayMode, masterLanguageMode, fontStyle, t, tr, tm, setLanguagePrefs]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function useTranslation() {
  return useContext(LanguageContext);
}
