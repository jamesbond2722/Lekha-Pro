import { FileText, FileQuestion, ClipboardList, Truck, FileMinus, HandCoins, Users, BookOpen, QrCode } from 'lucide-react';
import type { HubConfig } from './hubTypes';

/**
 * The Sales Hub. Every entry reuses a screen that already exists.
 * Feature keys match src/shared/voucherTypeFeatures.ts. E-Invoice Center is added in Phase 3E.
 */
export const SALES_HUB_CONFIG: HubConfig = {
  id: 'salesHub',
  view: 'salesHub',
  title: 'Sales Hub',
  defaultSection: 'invoice',
  entries: [
    { id: 'invoice', label: 'Sales Invoice', icon: FileText, target: { kind: 'voucherRegister', types: ['Sales'] }, releaseView: 'vouchers' },
    { id: 'quotation', label: 'Quotation', icon: FileQuestion, target: { kind: 'voucherRegister', types: ['Quotation'] }, releaseView: 'vouchers' },
    { id: 'salesOrder', label: 'Sales Order', icon: ClipboardList, target: { kind: 'voucherRegister', types: ['Sales Order'] }, releaseView: 'vouchers', featureKey: 'orders_and_challans' },
    { id: 'deliveryNote', label: 'Delivery Note', icon: Truck, target: { kind: 'voucherRegister', types: ['Delivery Note'] }, releaseView: 'vouchers', featureKey: 'orders_and_challans' },
    { id: 'creditNote', label: 'Credit Note', icon: FileMinus, target: { kind: 'voucherRegister', types: ['Credit Note'] }, releaseView: 'vouchers' },
    { id: 'receipt', label: 'Receipt', icon: HandCoins, target: { kind: 'voucherRegister', types: ['Receipt'] }, releaseView: 'vouchers' },
    { id: 'customersOutstanding', label: 'Customers Outstanding', icon: Users, target: { kind: 'billsOutstanding', side: 'receivable' }, releaseView: 'billsOutstanding' },
    { id: 'salesRegister', label: 'Sales Register', icon: BookOpen, target: { kind: 'dayBookType', voucherType: 'Sales' }, releaseView: 'daybook' },
    { id: 'einvoiceCenter', label: 'e-Invoice Center', icon: QrCode, target: { kind: 'openTab', view: 'einvoiceCenter', title: 'e-Invoice Center' }, releaseView: 'einvoiceCenter', featureKey: 'gst' }
  ]
};
