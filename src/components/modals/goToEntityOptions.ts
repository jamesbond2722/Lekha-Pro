import { Ledger, StockItem, VoucherType, AppView } from '../../types';
import { SearchOption } from './goToOptions';
import { 
  Book, 
  Box, 
  Receipt, 
  ShoppingCart, 
  ArrowDownLeft, 
  ArrowUpRight, 
  ArrowLeftRight, 
  FileText,
  Landmark,
  FileCheck,
  Percent,
  Calendar,
  Layers,
  Users,
  Database
} from 'lucide-react';

export function buildVoucherOptions(
  openVoucherModal: (type: VoucherType) => void,
  closeModal: () => void
): SearchOption[] {
  return [
    {
      id: 'vch_sales',
      category: 'Voucher',
      title: 'Sales Voucher (Tax Invoice)',
      subtitle: 'Record B2B/B2C goods sales & GST invoice',
      shortcut: 'F8',
      icon: Receipt,
      action: () => { openVoucherModal('Sales'); closeModal(); },
    },
    {
      id: 'vch_purchase',
      category: 'Voucher',
      title: 'Purchase Voucher (Vendor Bill)',
      subtitle: 'Record inward supply from suppliers',
      shortcut: 'F9',
      icon: ShoppingCart,
      action: () => { openVoucherModal('Purchase'); closeModal(); },
    },
    {
      id: 'vch_credit_note',
      category: 'Voucher',
      title: 'Credit Note (Sales Return)',
      subtitle: 'Reduce customer invoice amount or return goods',
      shortcut: 'Alt+F6',
      icon: ArrowDownLeft,
      action: () => { openVoucherModal('Credit Note'); closeModal(); },
    },
    {
      id: 'vch_debit_note',
      category: 'Voucher',
      title: 'Debit Note (Purchase Return)',
      subtitle: 'Reduce supplier bill amount or return goods',
      shortcut: 'Alt+F5',
      icon: ArrowUpRight,
      action: () => { openVoucherModal('Debit Note'); closeModal(); },
    },
    {
      id: 'vch_receipt',
      category: 'Voucher',
      title: 'Receipt Voucher',
      subtitle: 'Record money received from customers or income',
      shortcut: 'F6',
      icon: ArrowDownLeft,
      action: () => { openVoucherModal('Receipt'); closeModal(); },
    },
    {
      id: 'vch_payment',
      category: 'Voucher',
      title: 'Payment Voucher',
      subtitle: 'Record vendor payments or business expenses',
      shortcut: 'F5',
      icon: ArrowUpRight,
      action: () => { openVoucherModal('Payment'); closeModal(); },
    },
    {
      id: 'vch_contra',
      category: 'Voucher',
      title: 'Contra Voucher',
      subtitle: 'Cash deposit, withdrawal or inter-bank transfer',
      shortcut: 'F4',
      icon: ArrowLeftRight,
      action: () => { openVoucherModal('Contra'); closeModal(); },
    },
    {
      id: 'vch_journal',
      category: 'Voucher',
      title: 'Journal Voucher',
      subtitle: 'Adjustment and year-end entries',
      shortcut: 'F7',
      icon: FileText,
      action: () => { openVoucherModal('Journal'); closeModal(); },
    },
  ];
}

export function buildHubOptions(
  openTab: ((view: AppView, customTitle?: string) => void) | undefined,
  setActiveView: (view: AppView) => void,
  closeModal: () => void
): SearchOption[] {
  const navigate = (view: AppView, title: string) => {
    if (openTab) openTab(view, title);
    else setActiveView(view);
    closeModal();
  };

  return [
    {
      id: 'hub_banking',
      category: 'Report',
      title: 'Banking & BRS Hub',
      subtitle: 'Bank reconciliation, uncleared cheques & cheque book',
      shortcut: 'K',
      icon: Landmark,
      action: () => navigate('banking', 'Banking & BRS')
    },
    {
      id: 'hub_gst',
      category: 'Report',
      title: 'GST Return Filing Hub',
      subtitle: 'GSTR-1, GSTR-3B & 2B auto-reconciliation JSON exports',
      shortcut: 'H',
      icon: FileCheck,
      action: () => navigate('gstHub', 'GST Hub')
    },
    {
      id: 'hub_tax',
      category: 'Report',
      title: 'TDS, TCS & Tax Compliance Center',
      subtitle: 'TDS register, Form 26Q returns & Advance Tax Estimator',
      shortcut: 'X',
      icon: Percent,
      action: () => navigate('taxCenter', 'TDS & Tax')
    },
    {
      id: 'hub_compliance',
      category: 'Report',
      title: 'Statutory Compliance Calendar',
      subtitle: 'Track Indian tax due dates, filing status & ARN numbers',
      shortcut: 'M',
      icon: Calendar,
      action: () => navigate('compliance', 'Compliance Calendar')
    },
    {
      id: 'hub_inventory',
      category: 'Report',
      title: 'Advanced Inventory & Warehouse',
      subtitle: 'Batch tracking, expiry management & godown transfers',
      shortcut: 'W',
      icon: Layers,
      action: () => navigate('inventoryHub', 'Advanced Inventory')
    },
    {
      id: 'hub_institution',
      category: 'Report',
      title: 'Educational Trust & School Hub',
      subtitle: 'DCB student fee register, concessions & Section 80G donations',
      shortcut: 'E',
      icon: Users,
      action: () => navigate('institution', 'School / Trust Hub')
    },
    {
      id: 'hub_backup',
      category: 'Utility',
      title: 'Backup & Disaster Recovery Manager',
      subtitle: 'Create & restore atomic .lekhabak packages with SHA-256 integrity',
      shortcut: 'R',
      icon: Database,
      action: () => navigate('backupRestore', 'Backup & Restore')
    }
  ];
}

export function buildEntityOptions(
  ledgers: Ledger[],
  stockItems: StockItem[],
  setActiveView: (view: any) => void,
  closeModal: () => void
): SearchOption[] {
  const ledgerOptions: SearchOption[] = ledgers.map((l) => ({
    id: `led_${l.id}`,
    category: 'Ledger',
    title: l.name,
    subtitle: `Under: ${l.groupName || l.groupId} • GST: ${l.gstin || 'None'}`,
    icon: Book,
    action: () => {
      setActiveView('masters');
      closeModal();
    },
  }));

  const stockOptions: SearchOption[] = stockItems.map((i) => ({
    id: `stock_${i.id}`,
    category: 'Stock Item',
    title: i.name,
    subtitle: `Stock: ${i.currentQty} ${i.unitSymbol} • HSN: ${i.hsnCode} • GST: ${i.gstRatePercent}%`,
    icon: Box,
    action: () => {
      setActiveView('stockSummary');
      closeModal();
    },
  }));

  return [...ledgerOptions, ...stockOptions];
}
