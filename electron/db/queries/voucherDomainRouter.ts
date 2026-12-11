import type { SqliteDatabase } from '../types';
import {
  linkVouchers,
  getVoucherLinks,
  getPendingOrdersReport,
  listPendingLinkableDocuments,
  closeOrderShort
} from '../../engine/vouchers/documentFlowEngine';
import {
  getPendingBillsForLedger,
  autoAllocateReceipt,
  transferBillReference,
  getBillsOutstandingReport
} from '../../engine/vouchers/billTrackingEngine';
import { getVoucherCharges } from '../../engine/vouchers/voucherChargesEngine';
import {
  createPriceLevel,
  setPriceListItem,
  resolveItemRate,
  getLastSoldRate,
  listPriceLevels,
  listPriceListItems
} from '../../engine/vouchers/priceListEngine';
import {
  createCostCategory,
  createCostCentre,
  listCostCategories,
  listCostCentres,
  getCostCentreSummary,
  setBudget,
  getBudgetVsActual
} from '../../engine/vouchers/costCentreEngine';
import {
  listBudgetsWithActuals,
  deleteBudget
} from '../../engine/vouchers/budgetEngine';
import {
  validatePan,
  validateGstinChecksum,
  checkDuplicateInvoice,
  checkNegativeCash,
  checkNegativeStock,
  checkCreditLimit
} from '../../engine/vouchers/voucherControls';
import {
  saveRecurringVoucher,
  getRecurringVouchers,
  recordVoucherAttachment,
  getVoucherAttachments,
  saveCurrency,
  setExchangeRate,
  listCurrenciesWithRates,
  getForexVouchersSummary
} from '../../engine/vouchers/voucherExtrasEngine';
import {
  postRecurringVoucher,
  deleteRecurringVoucher
} from '../../engine/vouchers/recurringRunner';

export function executeVoucherDomainQuery(db: SqliteDatabase, queryName: string, params?: any): any {
  switch (queryName) {
    // Document Flow
    case 'voucher:link':
      return linkVouchers(db, params);
    case 'voucher:getLinks':
      return getVoucherLinks(db, params?.voucherId);
    case 'voucher:getPendingOrders':
      return getPendingOrdersReport(db, params);
    case 'voucher:listPendingLinkable':
      return listPendingLinkableDocuments(db, params || {});
    case 'voucher:closeShort':
      return closeOrderShort(db, params);

    // Bill Tracking
    case 'bill:getPending':
      return getPendingBillsForLedger(db, params?.ledgerId, params?.asOnDate, params?.excludeVoucherId);
    case 'bill:getOutstandingReport':
      return getBillsOutstandingReport(db, params);
    case 'bill:autoAllocate':
      return autoAllocateReceipt(db, params);
    case 'bill:transfer':
      return transferBillReference(db, params);

    // Charges
    case 'charge:getByVoucher':
      return getVoucherCharges(db, params?.voucherId);

    // Price Levels
    case 'price:createLevel':
      return createPriceLevel(db, params?.name);
    case 'price:listLevels':
      return listPriceLevels(db);
    case 'price:setItem':
      return setPriceListItem(db, params);
    case 'price:listItems':
      return listPriceListItems(db, params?.levelId);
    case 'price:resolveRate':
      return resolveItemRate(db, params);
    case 'price:getLastSold':
      return getLastSoldRate(db, params);

    // Cost Centres
    case 'cost:listCategories':
      return listCostCategories(db);
    case 'cost:listCentres':
      return listCostCentres(db);
    case 'cost:createCategory':
      return createCostCategory(db, params);
    case 'cost:createCentre':
      return createCostCentre(db, params);
    case 'cost:getSummary':
      return getCostCentreSummary(db, params);
    case 'cost:setBudget':
      return setBudget(db, params);
    case 'cost:getBudgetVsActual':
      return getBudgetVsActual(db, params);
    case 'cost:listBudgets':
      return listBudgetsWithActuals(db, params?.fyId);
    case 'cost:deleteBudget':
      return deleteBudget(db, params?.id);

    // Controls
    case 'control:validatePan':
      return validatePan(params?.pan);
    case 'control:validateGstin':
      return validateGstinChecksum(params?.gstin);
    case 'control:checkDuplicate':
      return checkDuplicateInvoice(db, params);
    case 'control:checkNegativeCash':
      return checkNegativeCash(db, params);
    case 'control:checkNegativeStock':
      return checkNegativeStock(db, params);
    case 'control:checkCreditLimit':
      return checkCreditLimit(db, params);

    // Recurring & Currency
    case 'recurring:save':
      return saveRecurringVoucher(db, params);
    case 'recurring:get':
      return getRecurringVouchers(db, params?.dueOnly, params?.asOnDate);
    case 'recurring:post':
      return postRecurringVoucher(db, params || {});
    case 'recurring:delete':
      return deleteRecurringVoucher(db, params?.id);
    case 'attachment:record':
      return recordVoucherAttachment(db, params);
    case 'attachment:get':
      return getVoucherAttachments(db, params?.voucherId);
    case 'currency:save':
      return saveCurrency(db, params);
    case 'currency:setRate':
      return setExchangeRate(db, params);
    case 'currency:list':
      return listCurrenciesWithRates(db, params?.asOnDate);
    case 'currency:forexSummary':
      return getForexVouchersSummary(db);

    default:
      return undefined;
  }
}
