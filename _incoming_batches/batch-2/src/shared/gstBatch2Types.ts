/**
 * gstBatch2Types.ts
 * ---------------------------------------------------------------------------
 * Batch 2 shared types. Self-contained so Batch 3/4/5 can import without
 * pulling Batch 2 engine code.
 * ---------------------------------------------------------------------------
 */

export type ExportType =
  | 'EXPWP'
  | 'EXPWOP'
  | 'SEZWP'
  | 'SEZWOP'
  | 'DEEMED_EXPORT';

export type GstHead = 'igst' | 'cgst' | 'sgst' | 'cess';

export interface GstHeadAmounts {
  igstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  cessPaise: number;
}

export interface Gstr3bExternalItcInputs {
  /** Gross 2B ITC per head (INCLUDES 17(5) blocked credit, EXCLUDES 16(4) & PoS). */
  itcAvailableAllOther: GstHeadAmounts;
  /** ITC on import goods (4(A)(1)). */
  itcAvailableImportGoods?: GstHeadAmounts;
  /** ITC on import services (4(A)(2)). */
  itcAvailableImportServices?: GstHeadAmounts;
  /** ITC on RCM purchases (4(A)(3)). */
  itcAvailableRcm?: GstHeadAmounts;
  /** ITC via ISD (4(A)(4)). */
  itcAvailableIsd?: GstHeadAmounts;
  /** Permanent reversals â€” Rules 38, 42, 43 + Sec 17(5) (4(B)(1)). */
  itcReversedRule42_43: GstHeadAmounts;
  /** Temporary reversals â€” Rules 37, 37A, deferred/held (4(B)(2)). */
  itcReversedOthers: GstHeadAmounts;
  /** Reclaimed from earlier 4(B)(2) â€” NEVER 17(5) (4(D)(1)). */
  itcReclaimedFromEarlier4B2?: GstHeadAmounts;
  /** 16(4) time-barred + PoS-restricted (4(D)(2)). */
  itcReversed16_4?: GstHeadAmounts;
}

export interface Gstr3bOutputLiability {
  /** Output IGST (3.1(a) IGST + 3.1(b) IGST + 3.1(c) IGST + 3.1(e) IGST). */
  igstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  cessPaise: number;
  /** RCM liability (3.1(d)) â€” must be paid 100% in cash. */
  rcmLiability: GstHeadAmounts;
}

export interface Rule86bInputs {
  /** Monthly taxable outward supply (excl. exempt & zero-rated), paise. */
  taxableOutwardPaise: number;
  /** Cumulative 1% cash already paid this FY, EXCLUDING RCM. Paise. */
  rule86bCumulativeCashAbove1PctPaise: number;
  /** Trader-only Rule 31D (RSP) outward tax, paise. */
  rule31dOutwardTaxPaise: number;
  /** Statutory exemptions (Notif. 20/2025-CT Â§ 86B(d)(f)). */
  rule86bExemptIncomeTax: boolean;
  rule86bExemptRefund: boolean;
  rule86bExemptGovtEntity: boolean;
  rule86bExemptRule31dTrader: boolean;
}

export interface SetOffInputs {
  /** Output liability (3.1(a)+(b)+(c)+(e)). */
  output: Gstr3bOutputLiability;
  /** Available ITC per head (post 4(B) reversals) â€” the value that may be set off. */
  availableItc: GstHeadAmounts;
  /** Rule 86B inputs (see Rule86bInputs). */
  rule86b: Rule86bInputs;
}

export interface SetOffResult {
  /** Amount paid per head from each source. */
  paidByIgstCredit: GstHeadAmounts;
  paidByCgstCredit: GstHeadAmounts;
  paidBySgstCredit: GstHeadAmounts;
  paidByCessCredit: GstHeadAmounts;
  paidInCash: GstHeadAmounts;
  /** Residual unused ITC per head after set-off. */
  remainingItc: GstHeadAmounts;
  /** Effective Rule 86B cap applied (min 1% cash) in paise per head. */
  rule86bCashFloorPaise: GstHeadAmounts;
  /** True when Rule 86B triggered and reduced ITC utilisation. */
  rule86bApplied: boolean;
  /** True when Rule 86B(f) Rule 31D trader exemption was proportionately applied. */
  rule86bRule31dApplied: boolean;
  /** Plain-English notes for the accountant banner. */
  warnings: StatutoryWarning[];
}

export interface StatutoryWarning {
  code: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
  citation?: string;
  /** Optional paise the warning refers to (for UI drill-down). */
  amountPaise?: number;
}

export interface Rule46InvoiceInput {
  documentType: 'invoice' | 'credit_note' | 'debit_note';
  isFinancialCn?: boolean;
  voucherDate: string;
  serialNo: string;
  supplierGstin: string;
  recipientGstin?: string;
  recipientName?: string;
  recipientAddress?: string;
  recipientStateCode?: string;
  placeOfSupplyCode: string;
  supplierStateCode: string;
  annualTurnoverPaise: number;
  lines: Array<{
    hsn: string;
    isService: boolean;
    taxablePaise: number;
    qtyMilli: number;
    gstRatePercent: number;
  }>;
  /** If this is a GST tax credit note, the original invoice date (ISO). */
  originalInvoiceDate?: string;
  /** If GSTR-9 has been filed, pass the filing date (ISO) to override 30-Nov. */
  gstr9FilingDate?: string;
}

export interface Rule46Result {
  ok: boolean;
  errors: StatutoryWarning[];
  warnings: StatutoryWarning[];
}
