/**
 * LekhaPro: Advanced Inventory Types
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (all integer paise), all quantities integer thousandths (qty_milli).
 */

export type ValuationMethod =
  | 'DEFAULT'
  | 'FIFO'
  | 'LIFO'
  | 'WEIGHTED_AVG'
  | 'LAST_PURCHASE'
  | 'STANDARD'
  | 'AT_ZERO_COST';

export type ConcreteValuationMethod = Exclude<ValuationMethod, 'DEFAULT'>;

export type NegativeStockMode = 'ALLOW' | 'WARN' | 'BLOCK';

export type SerialStatus = 'in_stock' | 'sold' | 'returned' | 'scrap';

export type TransferStatus = 'dispatched' | 'in_transit' | 'received' | 'cancelled';

export interface BatchRecord {
  id: string;
  item_id: string;
  batch_no: string;
  mfg_date: string | null;
  expiry_date: string;
  mrp_paise: number;
  created_at: string;
  updated_at: string;
}

export interface BatchStock {
  batchId: string;
  batchNo: string;
  itemId: string;
  godownId: string;
  currentQtyMilli: number;
  mfgDate: string | null;
  expiryDate: string;
  mrpPaise: number;
  isExpired: boolean;
  daysToExpiry: number;
}

export interface SerialRecord {
  id: string;
  item_id: string;
  serial_no: string;
  status: SerialStatus;
  purchase_voucher_id: string | null;
  sale_voucher_id: string | null;
  warranty_to: string | null;
  created_at: string;
  updated_at: string;
}

export interface BomLine {
  id?: string;
  componentItemId: string;
  componentItemName?: string;
  qtyMilli: number;
  scrapBp: number;
}

export interface BomByproduct {
  id?: string;
  byproductItemId: string;
  byproductItemName?: string;
  qtyMilli: number;
  costAllocationBp: number;
}

export interface BomRecord {
  id: string;
  itemId: string;
  itemName?: string;
  name: string;
  version: number;
  outputQtyMilli: number;
  lines: BomLine[];
  byproducts: BomByproduct[];
}

export interface LandedCostCharge {
  id: string;
  voucher_id: string;
  charge_name: string;
  ledger_id: string | null;
  amount_paise: number;
  allocation_method: 'VALUE' | 'QUANTITY' | 'WEIGHT';
  created_at: string;
}

export interface PhysicalStockCountRecord {
  id: string;
  godown_id: string;
  item_id: string;
  count_date: string;
  system_qty_milli: number;
  physical_qty_milli: number;
  variance_qty_milli: number;
  reason_code: 'damage' | 'theft' | 'expiry' | 'counting_error' | 'normal_loss' | 'other' | null;
  adjustment_voucher_id: string | null;
  verified_by: string | null;
  created_at: string;
}

export interface GodownTransferItem {
  id?: string;
  itemId: string;
  itemName?: string;
  dispatchedQtyMilli: number;
  receivedQtyMilli?: number;
  ratePaise: number;
}

export interface GodownTransferRecord {
  id: string;
  transferNo: string;
  fromGodownId: string;
  fromGodownName?: string;
  toGodownId: string;
  toGodownName?: string;
  status: TransferStatus;
  dispatchDate: string;
  receiveDate: string | null;
  items: GodownTransferItem[];
}

export interface ReorderAlert {
  itemId: string;
  itemName: string;
  currentStockMilli: number;
  pendingPoMilli: number;
  pendingSoMilli: number;
  availableStockMilli: number;
  reorderLevelMilli: number;
  recommendedOrderMilli: number;
}

export interface AbcAnalysisItem {
  itemId: string;
  itemName: string;
  consumedQtyMilli: number;
  consumedValuePaise: number;
  cumulativeValuePercent: number;
  category: 'A' | 'B' | 'C';
}

export interface ValuationLot {
  movementId: string;
  date: string;
  qtyRemainingMilli: number;
  ratePaise: number;
}
