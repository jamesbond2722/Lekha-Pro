export type { SqliteDatabase } from '../db/types';

export interface PostVoucherEntryInput {
  id?: string;
  ledgerId: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
  narration?: string;
}

export interface PostVoucherStockMovementInput {
  id?: string;
  itemId: string;
  godownId?: string;
  batchNo?: string;
  mfgDate?: string;
  expiryDate?: string;
  movementType: 'IN' | 'OUT';
  qtyMilli: number;
  freeQtyMilli?: number;
  ratePaise: number;
  amountPaise: number;
  discountPercent?: number;
  gstRatePercent?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  igstPaise?: number;
  totalPaise?: number;
  isTaxInclusive?: boolean;
  inclusiveRatePaise?: number;
  serialNos?: string[];
}

export interface PostVoucherInput {
  id?: string;
  voucherTypeId: string;
  voucherType: string;
  seriesId?: string;
  voucherNumber?: string;
  preserveRequestedNumber?: boolean;
  date: string; // YYYY-MM-DD
  referenceNo?: string;
  referenceDate?: string;
  partyLedgerId?: string;
  sourceVoucherId?: string;
  isInterState?: boolean;
  isRcm?: boolean;
  isTaxInclusive?: boolean;
  narration?: string;
  subtotalPaise?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  igstPaise?: number;
  roundOffPaise?: number;
  totalPaise?: number;
  entries: PostVoucherEntryInput[];
  stockMovements?: PostVoucherStockMovementInput[];
  isOptional?: boolean;
  isPostDated?: boolean;
  instrumentType?: string;
  chequeNo?: string;
  chequeDate?: string;
  bankName?: string;
  acPayee?: boolean;
  transporterId?: string;
  transporterName?: string;
  transportMode?: string;
  vehicleNumber?: string;
  vehicleType?: string;
  transportDocNo?: string;
  transportDocDate?: string;
  distanceKm?: number;
  ewaySubSupplyType?: string;
  ewayTransactionType?: number;
  ewayBillNo?: string;
  ewayBillDate?: string;
  currencyCode?: string;
  exchangeRatePaise?: number;
  foreignTotalCents?: number;
  charges?: Array<{
    ledgerId: string;
    amountPaise: number;
    gstRateBp?: number;
    taxableFlag?: boolean;
  }>;
  billReferences?: Array<{
    ledgerId?: string;
    refType: 'NewRef' | 'AgstRef' | 'Advance' | 'OnAccount';
    refName: string;
    amountPaise: number;
    type: 'Dr' | 'Cr';
    dueDate?: string;
  }>;
  costCentres?: Array<{
    entryIndex?: number;
    costCentreId: string;
    amountPaise: number;
  }>;
  tdsDeduction?: {
    partyId: string;
    sectionCode: string;
    basePaise: number;
    rateBp: number;
    tdsPaise: number;
    certNo?: string;
  };
  performedBy?: string;
  overridePassword?: string;
  overrideReason?: string;
}

export interface PostVoucherResult {
  success: boolean;
  voucherId?: string;
  voucherNumber?: string;
  error?: string;
}

export interface CancelVoucherResult {
  success: boolean;
  voucherId?: string;
  error?: string;
}
