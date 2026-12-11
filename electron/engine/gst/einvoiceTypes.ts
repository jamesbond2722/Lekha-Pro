/**
 * LekhaPro: Phase 4B-1 — Form GST INV-01 (Version 1.1) Types & Readiness Structures
 * Rule: All internal amounts in INTEGER PAISE and quantities in INTEGER THOUSANDTHS (qtyMilli).
 * Rule: Strictly <= 300 lines.
 */

export type Inv01SupplyType = 'B2B' | 'SEZWP' | 'SEZWOP' | 'EXPWP' | 'EXPWOP' | 'DEXP';
export type Inv01DocType = 'INV' | 'CRN' | 'DBN';

export interface Inv01PartyBlockInput {
  gstin?: string | null;
  legalName: string;
  tradeName?: string | null;
  address1: string;
  address2?: string | null;
  location: string;
  pinCode: string;
  stateCode: string;
  placeOfSupply?: string;
  phone?: string | null;
  email?: string | null;
}

export interface Inv01DispatchOrShipInput {
  name: string;
  address1: string;
  address2?: string | null;
  location: string;
  pinCode: string;
  stateCode: string;
}

export interface Inv01LineInput {
  slNo: number;
  productDesc: string;
  isService?: boolean;
  hsnCode: string;
  qtyMilli: number;
  unitCode: string;
  unitPricePaise: number;
  discountPaise?: number;
  taxablePaise: number;
  gstRateBp: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  cessRateBp?: number;
  cessPaise?: number;
  cessNonAdvlPaise?: number;
  stateCessRateBp?: number;
  stateCessPaise?: number;
  otherChargesPaise?: number;
  totalItemPaise: number;
}

export interface Inv01ExportDetailsInput {
  shippingBillNo?: string | null;
  shippingBillDate?: string | null;
  portCode?: string | null;
  refundClaim?: 'Y' | 'N';
  foreignCurrency?: string | null;
  countryCode?: string | null;
  totalInvoiceForeignCents?: number;
}

export interface Inv01PrecedingDocInput {
  invoiceNo: string;
  invoiceDate: string; // YYYY-MM-DD
}

export interface Inv01PaymentDetailsInput {
  payeeName?: string;
  accountNo?: string;
  mode?: string;
  ifsc?: string;
  paymentTerms?: string;
  creditDays?: number;
}

export interface Inv01EwayTransportInput {
  transporterId?: string | null;
  transporterName?: string | null;
  transportMode?: '1' | '2' | '3' | '4';
  distanceKm: number;
  transportDocNo?: string | null;
  transportDocDate?: string | null;
  vehicleNo?: string | null;
  vehicleType?: 'R' | 'O';
}

export interface EinvoicePayloadInput {
  supplyType: Inv01SupplyType;
  reverseCharge?: boolean;
  igstOnIntra?: boolean;
  ecommerceGstin?: string | null;
  docType: Inv01DocType;
  docNo: string;
  docDate: string; // YYYY-MM-DD
  asOfDate?: string;
  seller: Inv01PartyBlockInput;
  buyer: Inv01PartyBlockInput;
  dispatchFrom?: Inv01DispatchOrShipInput | null;
  shipTo?: Inv01DispatchOrShipInput | null;
  items: Inv01LineInput[];
  invoiceDiscountPaise?: number;
  invoiceOtherChargesPaise?: number;
  roundOffPaise?: number;
  totalInvoicePaise: number;
  precedingDocs?: Inv01PrecedingDocInput[];
  exportDetails?: Inv01ExportDetailsInput | null;
  paymentDetails?: Inv01PaymentDetailsInput | null;
  ewayTransport?: Inv01EwayTransportInput | null;
  companyTurnoverPaise?: number;
  hsn6DigitThresholdPaise?: number;
  reportingWindowDays?: number | null;
}

export type EinvoiceFixScreen = 'gst_setup' | 'company_profile' | 'party_master' | 'voucher' | 'stock_item';

export interface EinvoiceReadinessProblem {
  code: string;
  field: string;
  message: string;
  fixLink: {
    screen: EinvoiceFixScreen;
    label: string;
    entityId?: string;
  };
}

export interface EinvoiceReadinessResult {
  ready: boolean;
  problems: EinvoiceReadinessProblem[];
}
