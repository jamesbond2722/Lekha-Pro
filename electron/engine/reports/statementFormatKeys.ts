/**
 * Mandatory total and balancing line codes for every Indian financial statement
 * format supported in electron/templates/formats/.
 */
export interface FormatKeyLines {
  mandatoryLines: string[];
  bsReservesLine: string;
  bsStockLine: string;
  bsLiabTotalLine: string;
  bsAssetTotalLine: string;
  plRevLine: string;
  plOtherIncLine: string;
  plIncTotalLine: string;
  plCogsLine: string;
  plOtherExpLine: string;
  plExpTotalLine: string;
  plNetLine: string;
}

const ICAI_KEYS: FormatKeyLines = {
  mandatoryLines: ['BS.L.TOT', 'BS.A.TOT', 'PL.XV'],
  bsReservesLine: 'BS.L.OF.RES',
  bsStockLine: 'BS.A.C.STK',
  bsLiabTotalLine: 'BS.L.TOT',
  bsAssetTotalLine: 'BS.A.TOT',
  plRevLine: 'PL.I.REV',
  plOtherIncLine: 'PL.II.OI',
  plIncTotalLine: 'PL.III.TOT',
  plCogsLine: 'PL.IV.COGS',
  plOtherExpLine: 'PL.IV.OTH',
  plExpTotalLine: 'PL.IV.TOT',
  plNetLine: 'PL.XV'
};

export const STATEMENT_FORMAT_KEYS: Record<string, FormatKeyLines> = {
  ICAI_NCE: ICAI_KEYS,
  SCHEDULE_III: {
    mandatoryLines: ['SCH3.BS.L.TOT', 'SCH3.BS.A.TOT', 'SCH3.PL.PAT'],
    bsReservesLine: 'SCH3.BS.L.RES_SURPLUS',
    bsStockLine: 'SCH3.BS.A.INV',
    bsLiabTotalLine: 'SCH3.BS.L.TOT',
    bsAssetTotalLine: 'SCH3.BS.A.TOT',
    plRevLine: 'SCH3.PL.REV',
    plOtherIncLine: 'SCH3.PL.OTH_INC',
    plIncTotalLine: 'SCH3.PL.TOT_INC',
    plCogsLine: 'SCH3.PL.COGS',
    plOtherExpLine: 'SCH3.PL.OTH_EXP',
    plExpTotalLine: 'SCH3.PL.TOT_EXP',
    plNetLine: 'SCH3.PL.PAT'
  },
  TRUST_IE: {
    mandatoryLines: ['TR.BS.L.TOT', 'TR.BS.A.TOT', 'TR.IE.SURPLUS'],
    bsReservesLine: 'TR.BS.L.GEN_FUND',
    bsStockLine: 'TR.BS.A.CURR',
    bsLiabTotalLine: 'TR.BS.L.TOT',
    bsAssetTotalLine: 'TR.BS.A.TOT',
    plRevLine: 'TR.IE.INC.OTH',
    plOtherIncLine: 'TR.IE.INC.INV',
    plIncTotalLine: 'TR.IE.INC.TOT',
    plCogsLine: 'TR.IE.EXP.CHARITABLE',
    plOtherExpLine: 'TR.IE.EXP.ADM',
    plExpTotalLine: 'TR.IE.EXP.TOT',
    plNetLine: 'TR.IE.SURPLUS'
  },
  SOCIETY_COOP: {
    mandatoryLines: ['SOC.BS.L.TOT', 'SOC.BS.A.TOT', 'SOC.IE.SURPLUS'],
    bsReservesLine: 'SOC.BS.L.GEN',
    bsStockLine: 'SOC.BS.A.OTH',
    bsLiabTotalLine: 'SOC.BS.L.TOT',
    bsAssetTotalLine: 'SOC.BS.A.TOT',
    plRevLine: 'SOC.IE.INC.MAINT',
    plOtherIncLine: 'SOC.IE.INC.INT',
    plIncTotalLine: 'SOC.IE.INC.TOT',
    plCogsLine: 'SOC.IE.EXP.REP',
    plOtherExpLine: 'SOC.IE.EXP.ADM',
    plExpTotalLine: 'SOC.IE.EXP.TOT',
    plNetLine: 'SOC.IE.SURPLUS'
  }
};

export function getFormatKeys(formatCode: string): FormatKeyLines {
  return STATEMENT_FORMAT_KEYS[formatCode] || ICAI_KEYS;
}
