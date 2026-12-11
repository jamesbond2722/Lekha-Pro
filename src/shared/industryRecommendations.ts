/**
 * src/shared/industryRecommendations.ts
 * ---------------------------------------------------------------------------
 * Phase 2 Polish (Screenshot: where ever possible give recommendation):
 * Central industry-standard guidance shown as "(Recommended)" hints across
 * Settings, Features (F11), Configure (F12), and Fixed Assets.
 * ---------------------------------------------------------------------------
 */

export interface SettingRecommendation {
  key: string;
  recommendedValue: string;
  shortBadge: string;
  explanation: string;
}

export const INDUSTRY_RECOMMENDATIONS: Record<string, SettingRecommendation> = {
  stock_valuation: {
    key: 'stock_valuation',
    recommendedValue: 'WEIGHTED_AVG',
    shortBadge: 'Recommended: Weighted Average (Trading/Hardware) · FIFO (Pharma/Expiry)',
    explanation: 'ICAI AS-2 accepts Weighted Average and FIFO; LIFO is not permitted under Indian accounting standards.',
  },
  negative_stock: {
    key: 'negative_stock',
    recommendedValue: 'warn',
    shortBadge: 'Recommended: Warn before saving',
    explanation: 'Alerts billing staff on stock mismatch without halting counter invoicing during busy hours.',
  },
  round_off: {
    key: 'round_off',
    recommendedValue: 'nearest',
    shortBadge: 'Recommended: Nearest ₹1',
    explanation: 'Standard Indian GST tax invoice convention (rounds 50 paise and above up to the next rupee).',
  },
  depreciation_non_corporate: {
    key: 'depreciation_non_corporate',
    recommendedValue: 'IT_WDV',
    shortBadge: 'Recommended: Income-Tax Block WDV (Proprietorship / Partnership)',
    explanation: 'Avoids deferred-tax differences when preparing books and Income-Tax returns for non-corporate firms.',
  },
  depreciation_company: {
    key: 'depreciation_company',
    recommendedValue: 'SCHEDULE_II',
    shortBadge: 'Recommended: Companies Act Schedule II (Pvt Ltd / Ltd)',
    explanation: 'Required for statutory financial statements alongside a separate Income-Tax Sec 32/33 block schedule.',
  },
  blocked_itc: {
    key: 'blocked_itc',
    recommendedValue: 'expense_gst',
    shortBadge: 'Recommended: Expense GST automatically (Sec 17(5))',
    explanation: 'Prevents accidental ineligible ITC claims on catering, personal vehicles, or club bills.',
  },
};
