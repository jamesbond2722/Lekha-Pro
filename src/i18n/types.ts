import type { ScreenTranslationKey } from './screenKeys';
export type { ScreenTranslationKey };

export type AppLanguage = 'en' | 'kn' | 'hi' | 'mr' | 'ta' | 'te' | 'gu' | 'bn' | 'ml';
export type LanguageDisplayMode = 'script' | 'bilingual' | 'english';
export type MasterLanguageMode = 'match_ui' | 'english' | 'bilingual';
export type FontStylePreset = 'modern' | 'classic';

export interface LanguageOption {
  code: AppLanguage;
  name: string;
  nativeName: string;
  regionHint: string;
  fontLabel: string;
  classicFontLabel?: string;
  primaryFont: string;
  classicFont?: string;
  sampleAccountingLine: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    regionHint: 'Standard Indian CA / GST terms',
    fontLabel: 'Inter Variable',
    primaryFont: '"Inter Variable"',
    sampleAccountingLine: 'Balance Sheet · Tax Invoice · Trial Balance'
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    regionHint: 'Karnataka accounting & GST terms',
    fontLabel: 'Noto Sans Kannada (Bundled Offline)',
    classicFontLabel: 'Noto Serif Kannada & Tiro Kannada (Print)',
    primaryFont: '"Noto Sans Kannada", "Anek Kannada Variable", "Lekha Kannada Native", "Nirmala Text", "Nirmala UI"',
    classicFont:
      '"Noto Serif Kannada", "Tiro Kannada", "Lekha Nudi Heritage", "Nirmala Text", serif',
    sampleAccountingLine: 'ಆಸ್ತಿ-ಹೊಣೆಗಾರಿಕೆ ಪಟ್ಟಿ · ಲಾಭ-ನಷ್ಟ ಖಾತೆ · ತೆರಿಗೆ ಬಿಲ್ಲು'
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    regionHint: 'North & Central India accounting',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Kokila / Aparajita / Nirmala)',
    primaryFont: '"Noto Sans Devanagari", "Anek Devanagari Variable", "Nirmala Text", "Nirmala UI", "Mangal"',
    classicFont:
      '"Lekha Devanagari Heritage", "Kokila", "Aparajita", "Mangal", "Nirmala Text", "Nirmala UI", "Anek Devanagari Variable", serif',
    sampleAccountingLine: 'तुलन पत्र (बैलेंस शीट) · लाभ-हानि खाता · कर चालान'
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    regionHint: 'Maharashtra Vyapar terms',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Kokila / Aparajita / Nirmala)',
    primaryFont: '"Noto Sans Devanagari", "Anek Devanagari Variable", "Nirmala Text", "Nirmala UI", "Mangal"',
    classicFont:
      '"Lekha Devanagari Heritage", "Kokila", "Aparajita", "Mangal", "Nirmala Text", "Nirmala UI", "Anek Devanagari Variable", serif',
    sampleAccountingLine: 'ताळेबंद · नफा-तोटा खाते · कर बीजक'
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    regionHint: 'Tamil Nadu accounting terms',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Vijaya / Latha / Nirmala)',
    primaryFont: '"Noto Sans Tamil", "Anek Tamil Variable", "Nirmala Text", "Nirmala UI", "Latha"',
    classicFont:
      '"Lekha Tamil Heritage", "Vijaya", "Latha", "Nirmala Text", "Nirmala UI", "Anek Tamil Variable", serif',
    sampleAccountingLine: 'இருப்புநிலைக் குறிப்பு · லாப நட்டக் கணக்கு · வரி ரசீது'
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    regionHint: 'AP & Telangana accounting terms',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Vani / Gautami / Nirmala)',
    primaryFont: '"Noto Sans Telugu", "Anek Telugu Variable", "Nirmala Text", "Nirmala UI", "Gautami"',
    classicFont:
      '"Lekha Telugu Heritage", "Vani", "Gautami", "Nirmala Text", "Nirmala UI", "Anek Telugu Variable", serif',
    sampleAccountingLine: 'బ్యాలెన్స్ షీಟ್ · లాభ-నష్టాల ఖాతా · పన్ను ఇన్‌ವಾಯ್ಸ್'
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    regionHint: 'Gujarat Naamun & GST terms',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Shruti / Nirmala)',
    primaryFont: '"Noto Sans Gujarati", "Anek Gujarati Variable", "Nirmala Text", "Nirmala UI", "Shruti"',
    classicFont:
      '"Lekha Gujarati Heritage", "Shruti", "Nirmala Text", "Nirmala UI", "Anek Gujarati Variable", serif',
    sampleAccountingLine: 'પાકું સરવૈયું · નફા-નુકસાન ખાતું · કર બિલ'
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    regionHint: 'West Bengal accounting terms',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Shonar Bangla / Nirmala)',
    primaryFont: '"Noto Sans Bengali", "Anek Bangla Variable", "Nirmala Text", "Nirmala UI", "Vrinda"',
    classicFont:
      '"Lekha Bangla Heritage", "Shonar Bangla", "Vrinda", "Nirmala Text", "Nirmala UI", "Anek Bangla Variable", serif',
    sampleAccountingLine: 'উদ্বর্তপত্র · লাভ-ক্ষতি হিসাব · কর চালান'
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    regionHint: 'Kerala accounting terms',
    fontLabel: 'Windows Native (Nirmala UI / Text)',
    classicFontLabel: 'Heritage Print (Kartika / Nirmala)',
    primaryFont: '"Noto Sans Malayalam", "Anek Malayalam Variable", "Nirmala Text", "Nirmala UI", "Kartika"',
    classicFont:
      '"Lekha Malayalam Heritage", "Kartika", "Nirmala Text", "Nirmala UI", "Anek Malayalam Variable", serif',
    sampleAccountingLine: 'ബാലൻസ് ഷീറ്റ് · ലാഭ-നഷ്ടക്കണക്ക് · നികുതി ബിൽ'
  }
];

export function isAppLanguage(val: unknown): val is AppLanguage {
  return typeof val === 'string' && LANGUAGE_OPTIONS.some((l) => l.code === val);
}

export function isDisplayMode(val: unknown): val is LanguageDisplayMode {
  return val === 'script' || val === 'bilingual' || val === 'english';
}

export function isMasterLanguageMode(val: unknown): val is MasterLanguageMode {
  return val === 'match_ui' || val === 'english' || val === 'bilingual';
}

export function isFontStylePreset(val: unknown): val is FontStylePreset {
  return val === 'modern' || val === 'classic';
}

export type CoreTranslationKey =
  | 'gatewayTitle'
  | 'gatewaySubtitle'
  | 'secMasters'
  | 'secTransactions'
  | 'secReports'
  | 'secCompliance'
  | 'navHome'
  | 'navNewSale'
  | 'navSalesInvoice'
  | 'navPurchaseBill'
  | 'navReceiveMoney'
  | 'navDayBook'
  | 'navPartiesItems'
  | 'navCreateMaster'
  | 'navAlterMasters'
  | 'navVouchersEntry'
  | 'navBalanceSheet'
  | 'navProfitAndLoss'
  | 'navTrialBalance'
  | 'navLedgerVouchers'
  | 'navBillsOutstanding'
  | 'navStockSummary'
  | 'navStockHub'
  | 'navGstReturns'
  | 'navBankingBrs'
  | 'navTdsTax'
  | 'navDueDates'
  | 'navPartnersCapital'
  | 'navBackupRestore'
  | 'navImportMigration'
  | 'navFeatures'
  | 'navSettings'
  | 'secOverview'
  | 'secBillingBooks'
  | 'secReportsGroup'
  | 'secGstBankingTax'
  | 'secDataSettings'
  | 'searchPrompt'
  | 'visualMode'
  | 'keyboardMode'
  | 'invTaxInvoice'
  | 'invCreditNote'
  | 'invDebitNote'
  | 'invBillSupply'
  | 'invBuyer'
  | 'invParticulars'
  | 'invQty'
  | 'invRate'
  | 'invAmount'
  | 'invGrandTotal'
  | 'invAmountInWords'
  | 'invAuthSignatory';

export type TranslationKey = CoreTranslationKey | ScreenTranslationKey;
