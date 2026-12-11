/**
 * gstBatch7Types.ts
 * ---------------------------------------------------------------------------
 * Types for Batch 7 corrections. Kept separate so Batch 3's
 * gstBatch3Types.ts is not modified.
 * ---------------------------------------------------------------------------
 */

/**
 * Rule 43 month-60 mode. Determined by company preference. Default is
 * 'spec_literal' to preserve Batch 3 behaviour (zero breaking change).
 *
 * - 'spec_literal'  : month-60 = Tc âˆ’ priorTmSum (forces exact sum in month 60)
 * - 'non_forced'    : every month = Tc Ã— E/F; if the sum at month 60 is short
 *                     of Tc, a separate "correction entry" is emitted AFTER
 *                     month 60 rather than forced in month 60.
 */
export type Rule43Month60Mode = 'spec_literal' | 'non_forced';

export interface Rule43InputV2 {
  capitalGoods: Array<{
    id: string;
    invoiceDate: string;
    totalItcPaise: number;
    igstItcPaise: number;
    cgstItcPaise: number;
    sgstItcPaise: number;
    cessItcPaise: number;
    usageMode: 'exclusive_taxable' | 'exclusive_exempt' | 'common';
    monthsElapsed: number;
    priorTmSumPaise: number;
  }>;
  exemptTurnoverPaise: number;
  totalTurnoverPaise: number;
  exclusiveToCommonSwitchIds?: string[];
  /** Defaults to 'spec_literal'. */
  month60Mode?: Rule43Month60Mode;
}

export interface Rule43ResultV2 {
  items: Array<{
    id: string;
    monthlyTcPaise: number;
    thisMonthTmPaise: number;
    cumulativeTmPaise: number;
    isMonth60: boolean;
    month60RemainderPaise: number;
    tieReductionPaise: number;
    /** Populated only when month60Mode === 'non_forced' and month-60 sum â‰  Tc. */
    postMonth60CorrectionPaise: number;
  }>;
  totalReversalThisPeriodPaise: number;
  /** Aggregate post-month-60 correction (only in non_forced mode). */
  postMonth60CorrectionTotalPaise: number;
  month60Mode: Rule43Month60Mode;
  warnings: Array<{
    code: string;
    severity: 'info' | 'warning' | 'danger';
    title: string;
    message: string;
    citation?: string;
    amountPaise?: number;
  }>;
}

/** Rule 46 validation options â€” used by rule46Validator.ts. */
export interface Rule46ValidatorOptions {
  /** Digits required for B2C goods invoices when ATO â‰¤ â‚¹5 Cr. Default 4. */
  b2cHsnDigitsAtSmallAto?: 4 | 6;
  /** Force strict (6-digit) HSN validation regardless of ATO for all B2C. */
  strictB2cHsn?: boolean;
}