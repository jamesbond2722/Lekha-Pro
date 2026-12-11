/**
 * LekhaPro: Phase 7A-2 — NIC Form EWB-01 Part-A & Transport Types
 * Rule: All internal money in INTEGER PAISE and quantities in INTEGER THOUSANDTHS (qtyMilli).
 * Rule: Strictly <= 300 lines.
 */

export type EwaySupplyType = 'O' | 'I';

/** NIC Sub-Supply Type codes: 1=Supply, 2=Import, 3=Export, 4=Job Work, 5=For Own Use, 6=Job Work Returns, 7=Sales Return, 8=Others, 9=SKD/CKD, 10=Line Sales, 11=Recipient Not Known, 12=Exhibition/Fairs */
export type EwaySubSupplyType = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12';

export type EwayDocType = 'INV' | 'BIL' | 'BOE' | 'CHL' | 'CNT' | 'OTH';
export type EwayTransportMode = '1' | '2' | '3' | '4';
export type EwayVehicleType = 'R' | 'O';
/** 1=Regular, 2=Bill To-Ship To, 3=Bill From-Dispatch From, 4=Combination of 2 & 3 */
export type EwayTransactionType = 1 | 2 | 3 | 4;

export interface EwayPartyBlockInput {
  gstin?: string | null;
  tradeName: string;
  address1: string;
  address2?: string | null;
  place: string;
  pinCode: string;
  stateCode: string;
  actualStateCode?: string;
}

export interface EwayLineInput {
  itemNo: number;
  productName: string;
  productDesc?: string;
  hsnCode: string;
  qtyMilli: number;
  qtyUnit: string;
  taxablePaise: number;
  cgstRateBp: number;
  sgstRateBp: number;
  igstRateBp: number;
  cessRateBp?: number;
  cessNonAdvolPaise?: number;
}

export interface EwayTransportInput {
  transporterId?: string | null;
  transporterName?: string | null;
  transportMode?: EwayTransportMode | '' | null;
  distanceKm?: number | null;
  transportDocNo?: string | null;
  transportDocDate?: string | null; // YYYY-MM-DD
  vehicleNo?: string | null;
  vehicleType?: EwayVehicleType | '' | null;
}

export interface EwayPayloadInput {
  voucherId?: string;
  isCancelled?: boolean;
  userGstin: string;
  supplyType: EwaySupplyType;
  subSupplyType: EwaySubSupplyType;
  subSupplyDesc?: string | null;
  docType: EwayDocType;
  docNo: string;
  docDate: string; // YYYY-MM-DD or ISO
  transactionType?: EwayTransactionType;
  from: EwayPartyBlockInput;
  to: EwayPartyBlockInput;
  items: EwayLineInput[];
  cgstValuePaise: number;
  sgstValuePaise: number;
  igstValuePaise: number;
  cessValuePaise?: number;
  cessNonAdvolValuePaise?: number;
  otherValuePaise?: number;
  totInvValuePaise: number;
  transport: EwayTransportInput;
}

export type EwayFixScreen =
  | 'company_profile'
  | 'party_master'
  | 'voucher'
  | 'stock_item'
  | 'transport_details';

export interface EwayReadinessProblem {
  code: string;
  field: string;
  message: string;
  fixLink: {
    screen: EwayFixScreen;
    label: string;
    entityId?: string;
  };
}

export interface EwayReadinessResult {
  ready: boolean;
  problems: EwayReadinessProblem[];
}
