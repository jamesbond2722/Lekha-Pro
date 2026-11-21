import { AppView } from '../../context/AppContext';
import { VoucherType, Ledger, StockItem } from '../../types';
import { 
  FileSpreadsheet, 
  BarChart3, 
  Scale, 
  Package, 
  FileCheck, 
  BookOpen, 
  SlidersHorizontal, 
  Database, 
  Receipt, 
  ShoppingCart, 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowLeftRight, 
  FileText, 
  Book, 
  Box,
  History,
  Calendar,
  Lock 
} from 'lucide-react';

export interface SearchOption {
  id: string;
  category: 'Report' | 'Voucher' | 'Utility' | 'Ledger' | 'Stock Item';
  title: string;
  subtitle: string;
  shortcut?: string;
  icon: any;
  action: () => void;
}

interface GoToBuilderParams {
  setActiveView: (view: AppView) => void;
  openTab?: (view: AppView, customTitle?: string, metadata?: any) => void;
  openVoucherModal: (type: VoucherType) => void;
  openLockDateModal?: () => void;
  closeModal: () => void;
  ledgers: Ledger[];
  stockItems: StockItem[];
}

export function buildGoToOptions({
  setActiveView,
  openTab,
  openVoucherModal,
  openLockDateModal,
  closeModal,
  ledgers,
  stockItems
}: GoToBuilderParams): { baseOptions: SearchOption[]; allOptions: SearchOption[] } {
  const baseOptions: SearchOption[] = [
    // Reports
    {
      id: 'rep_tb',
      category: 'Report',
      title: 'Trial Balance',
      subtitle: 'Debit and Credit balances verification',
      shortcut: 'T',
      icon: FileSpreadsheet,
      action: () => { setActiveView('trialBalance'); closeModal(); }
    },
    {
      id: 'rep_pnl',
      category: 'Report',
      title: 'Profit & Loss A/c',
      subtitle: 'Gross Profit, Trading Account and Net Income',
      shortcut: 'P',
      icon: BarChart3,
      action: () => { setActiveView('pnl'); closeModal(); }
    },
    {
      id: 'rep_bs',
      category: 'Report',
      title: 'Balance Sheet',
      subtitle: 'Capital, Liabilities and Asset holdings',
      shortcut: 'B',
      icon: Scale,
      action: () => { setActiveView('balanceSheet'); closeModal(); }
    },
    {
      id: 'rep_stock',
      category: 'Report',
      title: 'Stock Summary',
      subtitle: 'Inventory valuation, stock quantities and movement',
      shortcut: 'S',
      icon: Package,
      action: () => { setActiveView('stockSummary'); closeModal(); }
    },
    {
      id: 'rep_gst',
      category: 'Report',
      title: 'GST Summary (GSTR-1 & 3B)',
      subtitle: 'Taxable supply breakdown, ITC and HSN analysis',
      shortcut: 'G',
      icon: FileCheck,
      action: () => { setActiveView('gstSummary'); closeModal(); }
    },
    {
      id: 'rep_db',
      category: 'Report',
      title: 'Day Book',
      subtitle: 'Chronological transaction register',
      shortcut: 'D',
      icon: BookOpen,
      action: () => { setActiveView('daybook'); closeModal(); }
    },
    {
      id: 'rep_edit_log',
      category: 'Report',
      title: 'Audit Trail & Edit Log',
      subtitle: 'Companies Act 3(1) version history & hash chain verification',
      icon: History,
      action: () => { setActiveView('editLog'); closeModal(); }
    },
    {
      id: 'rep_cash_book',
      category: 'Report',
      title: 'Cash Book',
      subtitle: 'Cash receipts, payments and running balance',
      icon: BookOpen,
      action: () => {
        if (openTab) openTab('universalReport', 'Cash Book', { reportId: 'cash_book' });
        else setActiveView('universalReport');
        closeModal();
      }
    },
    {
      id: 'rep_bank_book',
      category: 'Report',
      title: 'Bank Book',
      subtitle: 'Bank ledger deposits, withdrawals and clearing balance',
      icon: BookOpen,
      action: () => {
        if (openTab) openTab('universalReport', 'Bank Book', { reportId: 'bank_book' });
        else setActiveView('universalReport');
        closeModal();
      }
    },
    {
      id: 'rep_receivables',
      category: 'Report',
      title: 'Bills Receivable & Ageing Analysis',
      subtitle: 'Overdue customer invoices bucketed 30-60-90+ days',
      icon: FileSpreadsheet,
      action: () => {
        if (openTab) openTab('universalReport', 'Receivables Ageing', { reportId: 'receivables_ageing' });
        else setActiveView('universalReport');
        closeModal();
      }
    },
    {
      id: 'rep_payables',
      category: 'Report',
      title: 'Bills Payable & Ageing Analysis',
      subtitle: 'Vendor dues and aging schedule',
      icon: FileSpreadsheet,
      action: () => {
        if (openTab) openTab('universalReport', 'Payables Ageing', { reportId: 'payables_ageing' });
        else setActiveView('universalReport');
        closeModal();
      }
    },

    // Vouchers
    {
      id: 'vch_sales',
      category: 'Voucher',
      title: 'Sales Voucher (Tax Invoice)',
      subtitle: 'Record B2B/B2C goods sales & GST invoice',
      shortcut: 'F8',
      icon: Receipt,
      action: () => { openVoucherModal('Sales'); closeModal(); }
    },
    {
      id: 'vch_purchase',
      category: 'Voucher',
      title: 'Purchase Voucher (Vendor Bill)',
      subtitle: 'Record inward supply from suppliers',
      shortcut: 'F9',
      icon: ShoppingCart,
      action: () => { openVoucherModal('Purchase'); closeModal(); }
    },
    {
      id: 'vch_receipt',
      category: 'Voucher',
      title: 'Receipt Voucher',
      subtitle: 'Record money received from customers or income',
      shortcut: 'F6',
      icon: ArrowDownLeft,
      action: () => { openVoucherModal('Receipt'); closeModal(); }
    },
    {
      id: 'vch_payment',
      category: 'Voucher',
      title: 'Payment Voucher',
      subtitle: 'Record vendor payments or business expenses',
      shortcut: 'F5',
      icon: ArrowUpRight,
      action: () => { openVoucherModal('Payment'); closeModal(); }
    },
    {
      id: 'vch_contra',
      category: 'Voucher',
      title: 'Contra Voucher',
      subtitle: 'Cash deposit, withdrawal or inter-bank transfer',
      shortcut: 'F4',
      icon: ArrowLeftRight,
      action: () => { openVoucherModal('Contra'); closeModal(); }
    },
    {
      id: 'vch_journal',
      category: 'Voucher',
      title: 'Journal Voucher',
      subtitle: 'Adjustment and year-end entries',
      shortcut: 'F7',
      icon: FileText,
      action: () => { openVoucherModal('Journal'); closeModal(); }
    },

    // Utilities
    {
      id: 'util_xml',
      category: 'Utility',
      title: 'Tally XML Migration & CSV',
      subtitle: 'Export/Import TallyPrime ENVELOPE XML files',
      shortcut: 'U',
      icon: Database,
      action: () => { setActiveView('xmlMigration'); closeModal(); }
    },
    {
      id: 'util_plugins',
      category: 'Utility',
      title: 'F11 Plugins & Features',
      subtitle: 'Thermal POS receipts, WhatsApp invoices, columns',
      shortcut: 'F11',
      icon: SlidersHorizontal,
      action: () => { setActiveView('plugins'); closeModal(); }
    },
    {
      id: 'util_yearend',
      category: 'Utility',
      title: 'Year-End Closing Wizard',
      subtitle: 'Close financial year, rollover P&L and carry forward Balance Sheet',
      shortcut: 'Y',
      icon: Calendar,
      action: () => { setActiveView('yearEndClosing'); closeModal(); }
    },
    {
      id: 'util_lockdates',
      category: 'Utility',
      title: 'Period Lock Dates',
      subtitle: 'Prevent posting or editing vouchers on or before locked cutoff date',
      shortcut: 'K',
      icon: Lock,
      action: () => {
        closeModal();
        if (openLockDateModal) openLockDateModal();
      }
    }
  ];

  const ledgerOptions: SearchOption[] = ledgers.map(l => ({
    id: `led_${l.id}`,
    category: 'Ledger',
    title: l.name,
    subtitle: `Under: ${l.groupName || l.groupId} • GST: ${l.gstin || 'None'}`,
    icon: Book,
    action: () => {
      setActiveView('masters');
      closeModal();
    }
  }));

  const stockOptions: SearchOption[] = stockItems.map(i => ({
    id: `stock_${i.id}`,
    category: 'Stock Item',
    title: i.name,
    subtitle: `Stock: ${i.currentQty} ${i.unitSymbol} • HSN: ${i.hsnCode} • GST: ${i.gstRatePercent}%`,
    icon: Box,
    action: () => {
      setActiveView('stockSummary');
      closeModal();
    }
  }));

  return {
    baseOptions,
    allOptions: [...baseOptions, ...ledgerOptions, ...stockOptions]
  };
}
