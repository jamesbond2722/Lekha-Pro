import type { AppLanguage } from '../types';
import { KN_CORE_PHRASES } from './kn_core';
import { KN_VOUCHER_MASTER_PHRASES } from './kn_vouchers';
import { KN_REPORT_HUB_PHRASES } from './kn_reports';
import { KN_MODAL_UI_PHRASES } from './kn_modals';
import { KN_EXTRA_PHRASES } from './kn_extra';
import { KN_ICAI_EXTRA_PHRASES } from './kn_icai_extra';
import { KN_UI_EXTRA_PHRASES } from './kn_ui_extra';
import { HI_CORE_PHRASES } from './hi_core';
import { HI_VOUCHER_MASTER_PHRASES } from './hi_vouchers';
import { HI_REPORT_HUB_PHRASES } from './hi_reports';
import { HI_MODAL_UI_PHRASES } from './hi_modals';
import { HI_EXTRA_PHRASES } from './hi_extra';
import { HI_ICAI_EXTRA_PHRASES } from './hi_icai_extra';
import { HI_UI_EXTRA_PHRASES } from './hi_ui_extra';
import { MR_PHRASES, GU_PHRASES, BN_PHRASES } from './regional_mr_gu_bn';
import { TA_PHRASES, TE_PHRASES, ML_PHRASES } from './regional_ta_te_ml';

const KN_DICT: Record<string, string> = {
  ...KN_CORE_PHRASES,
  ...KN_VOUCHER_MASTER_PHRASES,
  ...KN_REPORT_HUB_PHRASES,
  ...KN_MODAL_UI_PHRASES,
  ...KN_EXTRA_PHRASES,
  ...KN_ICAI_EXTRA_PHRASES,
  ...KN_UI_EXTRA_PHRASES
};

const HI_DICT: Record<string, string> = {
  ...HI_CORE_PHRASES,
  ...HI_VOUCHER_MASTER_PHRASES,
  ...HI_REPORT_HUB_PHRASES,
  ...HI_MODAL_UI_PHRASES,
  ...HI_EXTRA_PHRASES,
  ...HI_ICAI_EXTRA_PHRASES,
  ...HI_UI_EXTRA_PHRASES
};

export const PHRASE_DICTIONARIES: Partial<Record<AppLanguage, Record<string, string>>> = {
  kn: KN_DICT,
  hi: HI_DICT,
  mr: MR_PHRASES,
  gu: GU_PHRASES,
  bn: BN_PHRASES,
  ta: TA_PHRASES,
  te: TE_PHRASES,
  ml: ML_PHRASES
};
