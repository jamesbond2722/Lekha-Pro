/**
 * LekhaPro: Inventory Advanced Domain Query Router
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  createOrGetBatch,
  recordBatchMovement,
  getFefoBatches,
  getBatchStockReport,
  getExpiryReport
} from '../../engine/inventory/batchEngine';
import {
  registerSerialsOnPurchase,
  issueSerialsOnSale,
  getSerialHistory,
  getAvailableSerials,
  getWarrantyExpiryList
} from '../../engine/inventory/serialEngine';
import {
  createOrUpdateBom,
  getBomById,
  listBoms,
  executeManufacturingJournal
} from '../../engine/inventory/bomManufacturingEngine';
import {
  addLandedCostCharge,
  allocateLandedCostToVoucher
} from '../../engine/inventory/landedCostEngine';
import {
  generatePhysicalCountSheet,
  recordPhysicalStockCount,
  getPhysicalStockDiscrepancies
} from '../../engine/inventory/physicalStockEngine';
import {
  dispatchGodownTransfer,
  receiveGodownTransfer,
  getGodownTransfers
} from '../../engine/inventory/godownTransferEngine';
import {
  getReorderAlerts,
  generatePurchaseOrderPayloadFromShortages,
  computeAbcAnalysis,
  getSlowMovingAndDeadStock
} from '../../engine/inventory/reorderAndAnalyticsEngine';
import {
  computeItemValuationByMethod,
  computeItemValuationFifo,
  computeItemValuationWeightedAvg,
  compareItemValuations,
  recalculateCogsAndValuation,
  getTotalClosingStockValue
} from '../../engine/inventory/valuationEngine';
import {
  getStockAgeingReport,
  getItemProfitabilityReport,
  getGodownStockSummaryReport,
  getItemMovementRegister,
  getNegativeAndExpiryExceptions
} from '../../engine/inventory/inventoryReportsEngine';

export function executeInventoryDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  switch (queryName) {
    // Batches & FEFO
    case 'inventory:createBatch':
      return createOrGetBatch(db, params);
    case 'inventory:recordBatchMovement':
      return recordBatchMovement(db, params);
    case 'inventory:getFefoBatches':
      return getFefoBatches(db, params);
    case 'inventory:getBatchStockReport':
      return getBatchStockReport(db, params || {});
    case 'inventory:getExpiryReport':
      return getExpiryReport(db, params || {});

    // Serials
    case 'inventory:registerSerials':
      return registerSerialsOnPurchase(db, params);
    case 'inventory:issueSerials':
      return issueSerialsOnSale(db, params);
    case 'inventory:getSerialHistory':
      return getSerialHistory(db, params?.itemId, params?.serialNo);
    case 'inventory:getAvailableSerials':
      return getAvailableSerials(db, params?.itemId);
    case 'inventory:getWarrantyExpiryList':
      return getWarrantyExpiryList(db, params?.beforeDate);

    // BOM & Manufacturing
    case 'inventory:saveBom':
      return createOrUpdateBom(db, params);
    case 'inventory:getBom':
      return getBomById(db, params?.bomId);
    case 'inventory:listBoms':
      return listBoms(db);
    case 'inventory:executeManufacturing':
      return executeManufacturingJournal(db, params);

    // Landed Cost
    case 'inventory:addLandedCost':
      return addLandedCostCharge(db, params);
    case 'inventory:allocateLandedCost':
      return allocateLandedCostToVoucher(db, params?.voucherId);

    // Physical Stock
    case 'inventory:generateCountSheet':
      return generatePhysicalCountSheet(db, params?.godownId);
    case 'inventory:recordPhysicalCount':
      return recordPhysicalStockCount(db, params);
    case 'inventory:getPhysicalDiscrepancies':
      return getPhysicalStockDiscrepancies(db, params || {});

    // Godown Transfers
    case 'inventory:dispatchTransfer':
      return dispatchGodownTransfer(db, params);
    case 'inventory:receiveTransfer':
      return receiveGodownTransfer(db, params);
    case 'inventory:getTransfers':
      return getGodownTransfers(db, params);

    // Reorder & Analytics
    case 'inventory:getReorderAlerts':
      return getReorderAlerts(db);
    case 'inventory:generateShortagesPo':
      return generatePurchaseOrderPayloadFromShortages(db);
    case 'inventory:computeAbc':
      return computeAbcAnalysis(db, params);
    case 'inventory:getSlowMoving':
      return getSlowMovingAndDeadStock(db, params?.daysThreshold);

    // Valuation & COGS
    case 'inventory:computeValuation':
      return computeItemValuationByMethod(db, params?.itemId, params?.asOfDate, params?.method);
    case 'inventory:compareValuations':
      return compareItemValuations(db, params?.itemId, params?.asOfDate);
    case 'inventory:computeValuationFifo':
      return computeItemValuationFifo(db, params?.itemId, params?.asOfDate);
    case 'inventory:computeValuationWeightedAvg':
      return computeItemValuationWeightedAvg(db, params?.itemId, params?.asOfDate);
    case 'inventory:recalculateCogs':
      return recalculateCogsAndValuation(db, params?.itemId, params?.fromDate);
    case 'inventory:getTotalClosingStock':
      return getTotalClosingStockValue(db, params?.asOfDate);

    // Inventory Reports (Ageing, Profitability, Godowns, Register, Exceptions)
    case 'inventory:getStockAgeing':
      return getStockAgeingReport(db, params?.asOfDate);
    case 'inventory:getItemProfitability':
      return getItemProfitabilityReport(db, params);
    case 'inventory:getGodownSummary':
      return getGodownStockSummaryReport(db, params?.asOfDate);
    case 'inventory:getItemMovementRegister':
      return getItemMovementRegister(db, params);
    case 'inventory:getExceptions':
      return getNegativeAndExpiryExceptions(db, params?.asOfDate);

    default:
      return null;
  }
}
