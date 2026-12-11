import { getDbBridge } from './dbBridge';
import {
  applyDensity,
  applyLanguageTypography,
  applyTextSize,
  applyTheme,
  isUiDensity,
  TEXT_SIZES,
  TextSizeName,
  UiDensity
} from '../theme/applyTheme';
import { DEFAULT_THEME, isThemeId, ThemeId } from '../theme/themeTokens';
import {
  AppLanguage,
  FontStylePreset,
  isAppLanguage,
  isDisplayMode,
  isFontStylePreset,
  isMasterLanguageMode,
  LanguageDisplayMode,
  MasterLanguageMode
} from '../i18n/types';

const TEXT_SIZE_ORDER: TextSizeName[] = ['small', 'normal', 'large', 'extraLarge'];

export const TEXT_SIZE_LABELS: Record<TextSizeName, string> = {
  small: 'Small (14px)',
  normal: 'Normal (15px)',
  large: 'Large (17px)',
  extraLarge: 'Extra large (20px)'
};

export interface AppearanceSettings {
  theme: ThemeId;
  textSize: TextSizeName;
  density: UiDensity;
  language: AppLanguage;
  displayMode: LanguageDisplayMode;
  masterLanguageMode: MasterLanguageMode;
  fontStyle: FontStylePreset;
}

function isTextSizeName(v: unknown): v is TextSizeName {
  return typeof v === 'string' && v in TEXT_SIZES;
}

export async function loadAppearanceSettings(): Promise<AppearanceSettings> {
  const db = getDbBridge();
  if (!db?.getAppSettings) {
    return {
      theme: DEFAULT_THEME,
      textSize: 'normal',
      density: 'comfortable',
      language: 'en',
      displayMode: 'script',
      masterLanguageMode: 'match_ui',
      fontStyle: 'classic'
    };
  }
  const res = await db.getAppSettings();
  const map = res?.success && res.data ? res.data : {};
  const theme: ThemeId = isThemeId(map.theme) ? map.theme : DEFAULT_THEME;
  const textSize: TextSizeName = isTextSizeName(map.text_size) ? map.text_size : 'normal';
  const density: UiDensity = isUiDensity(map.ui_density) ? map.ui_density : 'comfortable';
  const language: AppLanguage = isAppLanguage(map.app_language) ? map.app_language : 'en';
  const displayMode: LanguageDisplayMode = isDisplayMode(map.language_display_mode)
    ? map.language_display_mode
    : 'script';
  const masterLanguageMode: MasterLanguageMode = isMasterLanguageMode(map.master_language_mode)
    ? map.master_language_mode
    : 'match_ui';
  let fontStyle: FontStylePreset = isFontStylePreset(map.font_style) ? map.font_style : 'classic';
  if (map.font_preset_migrated !== 'classic_v3') {
    fontStyle = 'classic';
    if (db?.setAppSetting) {
      void db.setAppSetting('font_style', 'classic');
      void db.setAppSetting('font_preset_migrated', 'classic_v3');
    }
  }

  applyTheme(theme);
  applyTextSize(textSize);
  applyDensity(density);
  applyLanguageTypography(language, fontStyle);
  return { theme, textSize, density, language, displayMode, masterLanguageMode, fontStyle };
}

export async function saveThemeSetting(theme: ThemeId): Promise<void> {
  applyTheme(theme);
  const db = getDbBridge();
  if (db?.setAppSetting) {
    await db.setAppSetting('theme', theme);
  }
}

export async function saveTextSizeSetting(size: TextSizeName): Promise<void> {
  applyTextSize(size);
  const db = getDbBridge();
  if (db?.setAppSetting) {
    await db.setAppSetting('text_size', size);
  }
}

export async function saveDensitySetting(density: UiDensity): Promise<void> {
  applyDensity(density);
  const db = getDbBridge();
  if (db?.setAppSetting) {
    await db.setAppSetting('ui_density', density);
  }
}

export async function saveLanguageSettings(prefs: {
  language: AppLanguage;
  displayMode: LanguageDisplayMode;
  masterLanguageMode?: MasterLanguageMode;
  fontStyle: FontStylePreset;
}): Promise<void> {
  applyLanguageTypography(prefs.language, prefs.fontStyle);
  const db = getDbBridge();
  if (db?.setAppSetting) {
    const writes: Array<Promise<unknown>> = [
      db.setAppSetting('app_language', prefs.language),
      db.setAppSetting('language_display_mode', prefs.displayMode),
      db.setAppSetting('font_style', prefs.fontStyle)
    ];
    if (prefs.masterLanguageMode) {
      writes.push(db.setAppSetting('master_language_mode', prefs.masterLanguageMode));
    }
    await Promise.all(writes);
  }
}

export function stepTextSize(current: TextSizeName, delta: 1 | -1): TextSizeName {
  const idx = TEXT_SIZE_ORDER.indexOf(current);
  const nextIdx = Math.min(TEXT_SIZE_ORDER.length - 1, Math.max(0, idx + delta));
  return TEXT_SIZE_ORDER[nextIdx];
}

export type VoucherDisplayMode = 'detailed' | 'summary';

const DETAILED_BY_DEFAULT_TYPES = new Set([
  'sales',
  'purchase',
  'credit note',
  'debit note'
]);

function voucherViewSettingKey(voucherType: string): string {
  const norm = (voucherType || 'voucher').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return `voucher_view_mode:${norm}`;
}

export function defaultVoucherViewMode(voucherType: string): VoucherDisplayMode {
  return DETAILED_BY_DEFAULT_TYPES.has((voucherType || '').trim().toLowerCase())
    ? 'detailed'
    : 'summary';
}

export async function loadVoucherViewMode(voucherType: string): Promise<VoucherDisplayMode> {
  const fallback = defaultVoucherViewMode(voucherType);
  const db = getDbBridge();
  if (!db?.getAppSettings) return fallback;
  try {
    const res = await db.getAppSettings();
    const map = res?.success && res.data ? res.data : {};
    const saved = map[voucherViewSettingKey(voucherType)];
    if (saved === 'detailed' || saved === 'summary') return saved;
  } catch {
    // non-fatal; use default
  }
  return fallback;
}

export async function saveVoucherViewMode(
  voucherType: string,
  mode: VoucherDisplayMode
): Promise<void> {
  const db = getDbBridge();
  if (db?.setAppSetting) {
    await db.setAppSetting(voucherViewSettingKey(voucherType), mode);
  }
}
