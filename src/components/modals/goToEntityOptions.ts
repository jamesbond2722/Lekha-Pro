import { openLedger } from '../../utils/openLedger';
import { Ledger, StockItem, VoucherType, AppView } from '../../types';
import { isViewEnabled } from '../../config/releaseScope';
import { SearchOption } from './goToOptions';
import { comboFor } from '../../shortcuts/shortcutHints';

const OPTION_VIEW: Record<string, AppView> = {
  rep_daybook: 'daybook',
  rep_ledger_vouchers: 'ledgerStatement',
  rep_trial_balance: 'trialBalance',
  rep_pnl: 'pnl',
  rep_balance_sheet: 'balanceSheet',
  rep_ratio_cashflow: 'ratioAndCashFlow',
  rep_stock_summary: 'stockSummary',
  rep_sales_hub: 'salesHub',
  rep_purchase_hub: 'purchaseHub',
  rep_accounts_hub: 'accountsHub',
  rep_tax_hub: 'taxHub',
  rep_data_hub: 'dataHub',
  rep_gst_summary: 'gstHub',
  rep_edit_log: 'editLog',
  rep_cash_book: 'universalReport',
  rep_bank_book: 'universalReport',
  rep_receivables: 'universalReport',
  rep_payables: 'universalReport',
  rep_bills_outstanding: 'billsOutstanding',
  rep_cost_centres: 'universalReport',
  rep_partners_capital: 'capitalNote',
  util_xml: 'xmlMigration',
  util_plugins: 'plugins',
  util_configure: 'configure',
  util_yearend: 'yearEndClosing',
  util_syscheck: 'systemCheck',
  hub_banking: 'banking',
  hub_gst: 'gstHub',
  hub_tax: 'taxCenter',
  hub_compliance: 'compliance',
  hub_inventory: 'inventoryHub',
  hub_institution: 'institution',
  hub_backup: 'backupRestore'
};

export function filterByReleaseScope(options: SearchOption[]): SearchOption[] {
  return options.filter((opt) => {
    const view = OPTION_VIEW[opt.id];
    return !view || isViewEnabled(view);
  });
}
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
      shortcut: comboFor('f8_sales') || 'F8',
      icon: Receipt,
      action: () => { openVoucherModal('Sales'); closeModal(); },
    },
    {
      id: 'vch_purchase',
      category: 'Voucher',
      title: 'Purchase Voucher (Vendor Bill)',
      subtitle: 'Record inward supply from suppliers',
      shortcut: comboFor('f9_purchase') || 'F9',
      icon: ShoppingCart,
      action: () => { openVoucherModal('Purchase'); closeModal(); },
    },
    {
      id: 'vch_credit_note',
      category: 'Voucher',
      title: 'Credit Note (Sales Return)',
      subtitle: 'Reduce customer invoice amount or return goods',
      shortcut: comboFor('alt_f6_credit_note') || 'Alt+F6',
      icon: ArrowDownLeft,
      action: () => { openVoucherModal('Credit Note'); closeModal(); },
    },
    {
      id: 'vch_debit_note',
      category: 'Voucher',
      title: 'Debit Note (Purchase Return)',
      subtitle: 'Reduce supplier bill amount or return goods',
      shortcut: comboFor('alt_f5_debit_note') || 'Alt+F5',
      icon: ArrowUpRight,
      action: () => { openVoucherModal('Debit Note'); closeModal(); },
    },
    {
      id: 'vch_receipt',
      category: 'Voucher',
      title: 'Receipt Voucher',
      subtitle: 'Record money received from customers or income',
      shortcut: comboFor('f6_receipt') || 'F6',
      icon: ArrowDownLeft,
      action: () => { openVoucherModal('Receipt'); closeModal(); },
    },
    {
      id: 'vch_payment',
      category: 'Voucher',
      title: 'Payment Voucher',
      subtitle: 'Record vendor payments or business expenses',
      shortcut: comboFor('f5_payment') || 'F5',
      icon: ArrowUpRight,
      action: () => { openVoucherModal('Payment'); closeModal(); },
    },
    {
      id: 'vch_contra',
      category: 'Voucher',
      title: 'Contra Voucher',
      subtitle: 'Cash deposit, withdrawal or inter-bank transfer',
      shortcut: comboFor('f4_contra') || 'F4',
      icon: ArrowLeftRight,
      action: () => { openVoucherModal('Contra'); closeModal(); },
    },
    {
      id: 'vch_journal',
      category: 'Voucher',
      title: 'Journal Voucher',
      subtitle: 'Adjustment and year-end entries',
      shortcut: comboFor('f7_journal') || 'F7',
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
      title: 'Banking & BRS',
      subtitle: 'Bank reconciliation, uncleared cheques & cheque book',
      shortcut: 'K',
      icon: Landmark,
      action: () => navigate('banking', 'Banking & BRS')
    },
    {
      id: 'hub_gst',
      category: 'Report',
      title: 'GST Returns',
      subtitle: 'GSTR-1, GSTR-3B and 2B match',
      shortcut: 'H',
      icon: FileCheck,
      action: () => navigate('gstHub', 'GST Returns')
    },
    {
      id: 'hub_einvoice_center',
      category: 'Report',
      title: 'e-Invoice Center',
      subtitle: 'Bulk validate, export IRP JSON files & track IRN queue',
      shortcut: 'Alt+N',
      icon: FileCheck,
      action: () => navigate('einvoiceCenter', 'e-Invoice Center')
    },
    {
      id: 'hub_eway_center',
      category: 'Report',
      title: 'E-Way Bill Center',
      subtitle: 'Prepare, bulk-export NIC EWB-01 JSON & track E-Way Bill status',
      shortcut: 'Alt+W',
      icon: FileCheck,
      action: () => navigate('ewayCenter', 'E-Way Bill Center')
    },
    {
      id: 'report_ledger_monthly_summary',
      category: 'Report',
      title: 'Ledger Monthly Summary',
      subtitle: 'Period buckets (Daily to Yearly) with Change View (Ctrl+H) & chart drill-down',
      icon: FileCheck,
      action: () => navigate('ledgerMonthlySummary', 'Ledger Monthly Summary')
    },
    { id: 'report_party_item_analysis', category: 'Report', title: 'Party-Item Analysis & Margin', subtitle: 'Per-item purchases, sales, effective rates, returns & margin', shortcut: 'Alt+Y', icon: FileCheck, action: () => navigate('partyItemAnalysis', 'Party-Item Analysis') },
    { id: 'report_movement_analysis', category: 'Report', title: 'Stock Movement & Transfer Analysis', subtitle: 'Group, category, item, ledger movement & godown transfers', shortcut: 'Alt+Shift+M', icon: FileCheck, action: () => navigate('movementAnalysis', 'Movement Analysis') },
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
      title: 'Educational Trust & School',
      subtitle: 'DCB student fee register, concessions and Section 80G donations',
      shortcut: 'E',
      icon: Users,
      action: () => navigate('institution', 'School / Trust')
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
  closeModal: () => void,
  openTab?: (view: AppView, customTitle?: string, metadata?: any) => void
): SearchOption[] {
  const ledgerOptions: SearchOption[] = ledgers.map((l) => ({
    id: `led_${l.id}`,
    category: 'Ledger',
    title: l.name,
    subtitle: `Under: ${l.groupName || l.groupId} • GST: ${l.gstin || 'None'}`,
    icon: Book,
    action: () => {
      if (openTab) {
        openLedger(l.id, { openTab, ledgerName: l.name, trail: ['Go To'] });
      } else {
        setActiveView('ledgerStatement');
      }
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
