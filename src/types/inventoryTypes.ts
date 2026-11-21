export interface Unit {
  id: string;
  companyId?: string;
  name: string;       // e.g. "Pieces"
  symbol: string;     // e.g. "Pcs"
  formalName?: string; // e.g. "PIECES"
  decimalPlaces: number;
  isCompound?: boolean;
  firstUnitId?: string | null;
  firstUnitSymbol?: string | null;
  conversionFactor?: number;
  secondUnitId?: string | null;
  secondUnitSymbol?: string | null;
}

export interface StockCategory {
  id: string;
  name: string;
  createdAt?: string;
}

export interface Godown {
  id: string;
  name: string;
  location?: string | null;
  isDefault: boolean;
  createdAt?: string;
}

export interface ItemGodownBalance {
  godownId: string;
  godownName?: string;
  openingQtyMilli: number;
  openingRatePaise: number;
  openingValuePaise: number;
}

export interface StockGroup {
  id: string;
  name: string;
  parentGroupId?: string | null;
  parentGroupName?: string | null;
  createdAt?: string;
}

export interface StockItem {
  id: string;
  companyId: string;
  name: string;
  alias?: string;
  stockGroupId?: string | null;
  stockGroupName?: string | null;
  stockCategoryId?: string | null;
  stockCategoryName?: string | null;
  godownBalances?: ItemGodownBalance[];
  unitId: string;
  unitSymbol: string;
  hsnCode: string;
  gstRatePercent: number; // 0, 5, 12, 18, 28
  openingQty: number;
  openingQtyMilli?: number;
  openingRatePaise: number;
  openingValuePaise: number;
  currentQty: number;
  currentQtyMilli?: number;
  standardSellingPricePaise: number;
  standardPurchasePricePaise: number;
  minStockLevel?: number;
  minStockLevelMilli?: number;
}
