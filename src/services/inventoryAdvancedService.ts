/**
 * LekhaPro: Frontend Advanced Inventory Service
 * Interacts with SQLite engine over IPC via window.electronAPI.executeQuery
 * Rule: Strictly < 300 lines.
 */

import type {
  BatchRecord,
  BatchStock,
  SerialRecord,
  BomRecord,
  BomLine,
  BomByproduct,
  LandedCostCharge,
  PhysicalStockCountRecord,
  GodownTransferRecord,
  GodownTransferItem,
  ReorderAlert,
  AbcAnalysisItem
} from '../../electron/engine/inventory/types';
import type { ItemValuationResult } from '../../electron/engine/inventory/valuationEngine';

async function executeQuery<T>(name: string, params?: any): Promise<T> {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.executeQuery) {
    return (window as any).electronAPI.executeQuery(name, params);
  }
  throw new Error('Electron API not available');
}

export const inventoryAdvancedService = {
  // Batches & FEFO
  async createBatch(input: {
    itemId: string;
    batchNo: string;
    mfgDate?: string | null;
    expiryDate: string;
    mrpPaise?: number;
  }): Promise<BatchRecord> {
    return executeQuery('inventory:createBatch', input);
  },

  async recordBatchMovement(input: {
    batchId: string;
    godownId: string;
    voucherId: string;
    movementType: 'IN' | 'OUT';
    qtyMilli: number;
    date: string;
  }): Promise<void> {
    return executeQuery('inventory:recordBatchMovement', input);
  },

  async getFefoBatches(input: {
    itemId: string;
    godownId?: string;
    asOfDate: string;
    requiredQtyMilli: number;
    allowExpired?: boolean;
  }): Promise<{ allocations: Array<{ batchId: string; batchNo: string; expiryDate: string; qtyMilli: number }>; fulfilledQtyMilli: number; shortageQtyMilli: number }> {
    return executeQuery('inventory:getFefoBatches', input);
  },

  async getBatchStockReport(filters: { itemId?: string; godownId?: string; asOfDate?: string } = {}): Promise<BatchStock[]> {
    return executeQuery('inventory:getBatchStockReport', filters);
  },

  async getExpiryReport(options: { daysThreshold?: number; asOfDate?: string } = {}): Promise<BatchStock[]> {
    return executeQuery('inventory:getExpiryReport', options);
  },

  // Serials
  async registerSerials(input: {
    itemId: string;
    serialNos: string[];
    purchaseVoucherId?: string;
    warrantyMonths?: number;
    purchaseDate?: string;
  }): Promise<SerialRecord[]> {
    return executeQuery('inventory:registerSerials', input);
  },

  async issueSerials(input: {
    itemId: string;
    serialNos: string[];
    saleVoucherId: string;
  }): Promise<void> {
    return executeQuery('inventory:issueSerials', input);
  },

  async getSerialHistory(itemId: string, serialNo: string): Promise<SerialRecord | null> {
    return executeQuery('inventory:getSerialHistory', { itemId, serialNo });
  },

  async getAvailableSerials(itemId: string): Promise<string[]> {
    return executeQuery('inventory:getAvailableSerials', { itemId });
  },

  async getWarrantyExpiryList(beforeDate: string): Promise<SerialRecord[]> {
    return executeQuery('inventory:getWarrantyExpiryList', { beforeDate });
  },

  // BOM & Manufacturing
  async saveBom(input: {
    itemId: string;
    name: string;
    outputQtyMilli: number;
    lines: BomLine[];
    byproducts?: BomByproduct[];
  }): Promise<BomRecord> {
    return executeQuery('inventory:saveBom', input);
  },

  async getBom(bomId: string): Promise<BomRecord | null> {
    return executeQuery('inventory:getBom', { bomId });
  },

  async executeManufacturing(input: {
    bomId: string;
    producedQtyMilli: number;
    destinationGodownId: string;
    sourceGodownId: string;
    overheadCostPaise?: number;
    date: string;
    voucherId?: string;
  }): Promise<{ voucherId: string; totalCostPaise: number; unitRatePaise: number }> {
    return executeQuery('inventory:executeManufacturing', input);
  },

  // Landed Cost
  async addLandedCost(input: {
    voucherId: string;
    chargeName: string;
    ledgerId?: string | null;
    amountPaise: number;
    allocationMethod: 'VALUE' | 'QUANTITY' | 'WEIGHT';
  }): Promise<LandedCostCharge> {
    return executeQuery('inventory:addLandedCost', input);
  },

  async allocateLandedCost(voucherId: string) {
    return executeQuery('inventory:allocateLandedCost', { voucherId });
  },

  // Physical Stock
  async generateCountSheet(godownId: string): Promise<Array<{ itemId: string; itemName: string; unitSymbol: string; systemQtyMilli: number }>> {
    return executeQuery('inventory:generateCountSheet', { godownId });
  },

  async recordPhysicalCount(input: {
    godownId: string;
    itemId: string;
    countDate: string;
    physicalQtyMilli: number;
    reasonCode?: 'damage' | 'theft' | 'expiry' | 'counting_error' | 'normal_loss' | 'other';
    verifiedBy?: string;
    autoCreateAdjustmentVoucher?: boolean;
  }): Promise<PhysicalStockCountRecord> {
    return executeQuery('inventory:recordPhysicalCount', input);
  },

  async getPhysicalDiscrepancies(filters: { godownId?: string; fromDate?: string; toDate?: string } = {}): Promise<PhysicalStockCountRecord[]> {
    return executeQuery('inventory:getPhysicalDiscrepancies', filters);
  },

  // Godown Transfers
  async dispatchTransfer(input: {
    fromGodownId: string;
    toGodownId: string;
    transferNo?: string;
    dispatchDate: string;
    items: GodownTransferItem[];
  }): Promise<GodownTransferRecord> {
    return executeQuery('inventory:dispatchTransfer', input);
  },

  async receiveTransfer(input: {
    transferId: string;
    receiveDate: string;
    receivedItems?: Array<{ itemId: string; receivedQtyMilli: number }>;
  }): Promise<GodownTransferRecord> {
    return executeQuery('inventory:receiveTransfer', input);
  },

  async getTransfers(filters?: { status?: string; fromGodownId?: string; toGodownId?: string }): Promise<GodownTransferRecord[]> {
    return executeQuery('inventory:getTransfers', filters);
  },

  // Reorder & Analytics
  async getReorderAlerts(): Promise<ReorderAlert[]> {
    return executeQuery('inventory:getReorderAlerts');
  },

  async generateShortagesPo() {
    return executeQuery('inventory:generateShortagesPo');
  },

  async computeAbc(options?: { fromDate?: string; toDate?: string }): Promise<AbcAnalysisItem[]> {
    return executeQuery('inventory:computeAbc', options);
  },

  async getSlowMoving(daysThreshold?: number) {
    return executeQuery('inventory:getSlowMoving', { daysThreshold });
  },

  // Valuation
  async computeValuationFifo(itemId: string, asOfDate: string): Promise<ItemValuationResult> {
    return executeQuery('inventory:computeValuationFifo', { itemId, asOfDate });
  },

  async computeValuationWeightedAvg(itemId: string, asOfDate: string): Promise<ItemValuationResult> {
    return executeQuery('inventory:computeValuationWeightedAvg', { itemId, asOfDate });
  },

  async recalculateCogs(itemId: string, fromDate: string) {
    return executeQuery('inventory:recalculateCogs', { itemId, fromDate });
  },

  async getTotalClosingStock(asOfDate: string): Promise<number> {
    return executeQuery('inventory:getTotalClosingStock', { asOfDate });
  }
};
