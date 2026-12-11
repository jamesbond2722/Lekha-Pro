import type { VoucherType } from '../types';

/**
 * Which company feature switch a voucher type needs. A type that is not listed here works
 * with no switch. This must match `feature_key` in electron/engine/vouchers/voucherMatrix.ts;
 * tests/voucherTypeTruthTable.test.ts fails if the two ever differ.
 */
export const VOUCHER_TYPE_FEATURE_KEY: Partial<Record<VoucherType, string>> = {
  'Stock Journal': 'inventory',
  'Physical Stock': 'inventory',
  'Delivery Note': 'orders_and_challans',
  'Receipt Note': 'orders_and_challans',
  'Rejections In': 'orders_and_challans',
  'Rejections Out': 'orders_and_challans',
  'Material In': 'orders_and_challans',
  'Material Out': 'orders_and_challans',
  'Sales Order': 'orders_and_challans',
  'Purchase Order': 'orders_and_challans',
  'Proforma Invoice': 'orders_and_challans',
  'Quotation': 'orders_and_challans',
  'Delivery Challan': 'orders_and_challans'
};

export function featureKeyForVoucherType(type: VoucherType): string | undefined {
  return VOUCHER_TYPE_FEATURE_KEY[type];
}
