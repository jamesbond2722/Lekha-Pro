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
  movementType: 'IN' | 'OUT';
  qtyMilli: number;
  ratePaise: number;
  amountPaise: number;
  discountPercent?: number;
  gstRatePercent?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  igstPaise?: number;
  totalPaise?: number;
}

export interface PostVoucherInput {
  id?: string;
  voucherTypeId: string;
  voucherType: string;
  seriesId?: string;
  voucherNumber?: string;
  date: string; // YYYY-MM-DD
  referenceNo?: string;
  referenceDate?: string;
  partyLedgerId?: string;
  isInterState?: boolean;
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
