import { PluginSettings } from '../types';

/**
 * Application defaults. These are settings, not data: no company, no ledger,
 * no voucher and no stock item is ever created from a default.
 */
export const DEFAULT_PLUGIN_SETTINGS: PluginSettings = {
  thermalReceipt: true,
  thermalPaperWidth: '80mm',
  whatsappShare: true,
  customWeightDimensions: true,
  eWayBillFields: true,
  multiCurrency: false,
  auditTrail: true,
  defaultVisualMode: true,
  theme: 'tally'
};
