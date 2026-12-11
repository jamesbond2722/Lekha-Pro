import { ShoppingCart, ScanLine, ClipboardList, PackageCheck, FileMinus, Wallet, Building2, BookOpen } from 'lucide-react';
import type { HubConfig } from './hubTypes';

/** The Purchase Hub. Every entry reuses a screen that already exists. */
export const PURCHASE_HUB_CONFIG: HubConfig = {
  id: 'purchaseHub',
  view: 'purchaseHub',
  title: 'Purchase Hub',
  defaultSection: 'bill',
  entries: [
    { id: 'bill', label: 'Purchase Bill', icon: ShoppingCart, target: { kind: 'voucherRegister', types: ['Purchase'] }, releaseView: 'vouchers' },
    { id: 'scanBill', label: 'Scan Bill (AI)', icon: ScanLine, target: { kind: 'view', view: 'scanBill' }, releaseView: 'scanBill' },
    { id: 'purchaseOrder', label: 'Purchase Order', icon: ClipboardList, target: { kind: 'voucherRegister', types: ['Purchase Order'] }, releaseView: 'vouchers', featureKey: 'orders_and_challans' },
    { id: 'receiptNote', label: 'Receipt Note', icon: PackageCheck, target: { kind: 'voucherRegister', types: ['Receipt Note'] }, releaseView: 'vouchers', featureKey: 'orders_and_challans' },
    { id: 'debitNote', label: 'Debit Note', icon: FileMinus, target: { kind: 'voucherRegister', types: ['Debit Note'] }, releaseView: 'vouchers' },
    { id: 'payment', label: 'Payment', icon: Wallet, target: { kind: 'voucherRegister', types: ['Payment'] }, releaseView: 'vouchers' },
    { id: 'suppliersOutstanding', label: 'Suppliers Outstanding', icon: Building2, target: { kind: 'billsOutstanding', side: 'payable' }, releaseView: 'billsOutstanding' },
    { id: 'purchaseRegister', label: 'Purchase Register', icon: BookOpen, target: { kind: 'dayBookType', voucherType: 'Purchase' }, releaseView: 'daybook' }
  ]
};
