/**
 * LekhaPro: GST Engine Types
 * Rule: Strictly < 300 lines.
 * Rule: All money in integer paise, all rates in integer basis points (rate_bp).
 */

export type SupplyType =
  | 'B2B'
  | 'B2CL'
  | 'B2CS'
  | 'EXPWP'
  | 'EXPWOP'
  | 'SEZWP'
  | 'SEZWOP'
  | 'NIL'
  | 'EXEMPT'
  | 'NON_GST'
  | 'RCM';

export type ItcClass =
  | 'eligible'
  | 'ineligible_17_5'
  | 'partial'
  | 'reversed'
  | 'imported';

export interface GstRateRecord {
  id: string;
  hsn_or_sac: string;
  description: string | null;
  rate_bp: number;
  cess_bp: number;
  effective_from: string;
  effective_to: string | null;
  source_note: string | null;
  verified_on: string | null;
}

export interface CompanyGstRegistration {
  id: string;
  gstin: string;
  legal_name: string;
  trade_name: string | null;
  state_code: string;
  is_default: number;
  composition_scheme: number;
  qrmp_scheme: number;
  e_invoice_applicable: number;
  e_way_applicable: number;
  created_at: string;
  updated_at: string;
}

export interface VoucherGstLine {
  id: string;
  voucher_id: string;
  line_no: number;
  hsn: string;
  taxable_paise: number;
  rate_bp: number;
  cgst_paise: number;
  sgst_paise: number;
  igst_paise: number;
  cess_paise: number;
  itc_class: ItcClass;
  supply_type: SupplyType;
  created_at: string;
}

export interface Gstr1B2bInvoice {
  ctin: string;
  cname?: string;
  inum: string;
  idt: string;
  val: number; // in rupees for standard JSON export or paise in internal engine
  val_paise: number;
  pos: string;
  rchrg: 'Y' | 'N';
  inv_typ: 'R' | 'DE' | 'SEZWP' | 'SEZWOP';
  itms: Array<{
    num: number;
    itm_det: {
      rt: number; // rate percentage e.g. 18
      rate_bp: number;
      txval_paise: number;
      iamt_paise: number;
      camt_paise: number;
      samt_paise: number;
      csamt_paise: number;
    };
  }>;
}

export interface Gstr1HsnItem {
  num: number;
  hsn_sc: string;
  desc?: string;
  uqc: string;
  qty_milli: number;
  val_paise: number;
  txval_paise: number;
  iamt_paise: number;
  camt_paise: number;
  samt_paise: number;
  csamt_paise: number;
}

export interface Gstr1Summary {
  gstin: string;
  fp: string;
  b2b: Gstr1B2bInvoice[];
  b2cl: any[];
  b2cs: any[];
  cdnr: any[];
  cdnur: any[];
  exp: any[];
  nil: {
    nil_amt_paise: number;
    expt_amt_paise: number;
    ngsup_amt_paise: number;
  };
  hsn: { data: Gstr1HsnItem[] };
  doc_issue: {
    doc_det: Array<{
      doc_num: number;
      doc_typ: string;
      from: string;
      to: string;
      totnum: number;
      canc: number;
      net_issue: number;
    }>;
  };
}

export interface Gstr3bRow {
  txval_paise: number;
  iamt_paise: number;
  camt_paise: number;
  samt_paise: number;
  csamt_paise: number;
}

export interface Gstr3bSummary {
  gstin: string;
  period: string;
  table31: {
    outward_taxable: Gstr3bRow;
    zero_rated: Gstr3bRow;
    other_outward_nil_exempt: Gstr3bRow;
    inward_rcm: Gstr3bRow;
    non_gst_outward: Gstr3bRow;
  };
  table4: {
    itc_available_import_goods: Gstr3bRow;
    itc_available_import_services: Gstr3bRow;
    itc_available_rcm: Gstr3bRow;
    itc_available_isd: Gstr3bRow;
    itc_available_all_other: Gstr3bRow;
    itc_reversed_rule_42_43: Gstr3bRow;
    itc_reversed_others: Gstr3bRow;
    net_itc_paise: Gstr3bRow;
    ineligible_17_5: Gstr3bRow;
  };
  table5: {
    interstate_nil_exempt_paise: number;
    intrastate_nil_exempt_paise: number;
  };
  setOff: {
    liability: Gstr3bRow;
    paidByItc: Gstr3bRow;
    paidInCash: Gstr3bRow;
  };
}

export interface Gstr2bRecord {
  id: string;
  gstin: string;
  supplier_name: string | null;
  invoice_no: string;
  invoice_date: string;
  invoice_type: string;
  invoice_value_paise: number;
  taxable_value_paise: number;
  igst_paise: number;
  cgst_paise: number;
  sgst_paise: number;
  cess_paise: number;
  filing_period: string;
  status: 'matched' | 'mismatch' | 'in_books_only' | 'in_2b_only' | 'duplicate';
  matched_voucher_id: string | null;
  tolerance_flag: number;
  created_at: string;
}

export interface Gstr2bMatchResult {
  total2bLines: number;
  matchedCount: number;
  mismatchCount: number;
  in2bOnlyCount: number;
  inBooksOnlyCount: number;
  itcAtRiskPaise: number;
}

export interface EwayBillRequest {
  supplyType: 'O' | 'I';
  subSupplyType: '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';
  docType: 'INV' | 'BIL' | 'BOE' | 'CHL' | 'OTH';
  docNo: string;
  docDate: string;
  fromGstin: string;
  fromStateCode: number;
  toGstin: string;
  toStateCode: number;
  totalValuePaise: number;
  cgstValuePaise: number;
  sgstValuePaise: number;
  igstValuePaise: number;
  cessValuePaise: number;
  transporterId?: string;
  transporterName?: string;
  transDocNo?: string;
  transDocDate?: string;
  vehicleNo?: string;
  vehicleType?: 'R' | 'O';
}

export interface EinvoiceRequest {
  version: '1.1';
  tranDtls: {
    taxSch: 'GST';
    supTyp: 'B2B' | 'B2G' | 'SEZWP' | 'SEZWOP' | 'EXPWP' | 'EXPWOP' | 'DEXP';
    regRev?: 'Y' | 'N';
  };
  docDtls: {
    typ: 'INV' | 'CRN' | 'DBN';
    no: string;
    dt: string;
  };
  sellerDtls: {
    gstin: string;
    lglNm: string;
    pos: string;
    addr1: string;
    loc: string;
    pin: number;
    stcd: string;
  };
  buyerDtls: {
    gstin: string;
    lglNm: string;
    pos: string;
    addr1: string;
    loc: string;
    pin: number;
    stcd: string;
  };
  valDtls: {
    assVal: number;
    cgstVal: number;
    sgstVal: number;
    igstVal: number;
    cesVal: number;
    rndOffAmt: number;
    totInvVal: number;
  };
  itemList: any[];
}
