import { AppView } from '../../context/AppContext';
import { VoucherType, Ledger, StockItem } from '../../types';
import { 
  FileSpreadsheet, BarChart3, Scale, Package, FileCheck, BookOpen, 
  SlidersHorizontal, Database, FileText, History, Calendar, Lock, AlertTriangle, Settings 
} from 'lucide-react';
import { buildVoucherOptions, buildEntityOptions, buildHubOptions, filterByReleaseScope } from './goToEntityOptions';
import { keyHint } from '../../shortcuts/shortcutHints';

export interface SearchOption {
  id: string;
  category: 'Report' | 'Voucher' | 'Utility' | 'Ledger' | 'Stock Item';
  title: string;
  subtitle: string;
  searchText?: string;
  shortcut?: string;
  icon: any;
  action: () => void;
}

interface GoToBuilderParams {
  setActiveView: (view: AppView) => void;
  openTab?: (view: AppView, customTitle?: string, metadata?: any) => void;
  openVoucherModal: (type: VoucherType) => void;
  openMasterModal?: (type: 'ledger' | 'stockItem' | 'group' | 'stockGroup') => void;
  openLockDateModal?: () => void;
  closeModal: () => void;
  ledgers: Ledger[];
  stockItems: StockItem[];
  entityType?: string;
}

export function buildGoToOptions({
  setActiveView,
  openTab,
  openVoucherModal,
  openMasterModal,
  openLockDateModal,
  closeModal,
  ledgers,
  stockItems,
  entityType
}: GoToBuilderParams) {
  const openView = (view: AppView, title?: string, metadata?: any) => {
    if (openTab && title) openTab(view, title, metadata);
    else setActiveView(view);
    closeModal();
  };

  const reportAndUtilityOptions: SearchOption[] = [
    // Reports
    {
      id: 'rep_daybook',
      category: 'Report',
      title: 'Day Book',
      subtitle: 'Chronological list of all vouchers passed today or in period',
      shortcut: 'D',
      icon: BookOpen,
      action: () => openView('daybook', 'Day Book')
    },
    {
      id: 'rep_ledger_vouchers',
      category: 'Report',
      title: 'Ledger Vouchers / Monthly Summary',
      subtitle: 'Full ledger entries, running balance & monthly summary (F12 configurable)',
      shortcut: 'L',
      icon: BookOpen,
      action: () => openView('ledgerStatement', 'Ledger Vouchers')
    },
    {
      id: 'rep_trial_balance',
      category: 'Report',
      title: 'Trial Balance',
      subtitle: 'Summary of ledger debit and credit balances with Dr == Cr check',
      shortcut: 'T',
      icon: Scale,
      action: () => openView('trialBalance', 'Trial Balance')
    },
    {
      id: 'rep_pnl',
      category: 'Report',
      title: 'Profit & Loss A/c',
      subtitle: 'Income statement, gross profit, indirect expenses and net profit',
      shortcut: 'P',
      icon: BarChart3,
      action: () => openView('pnl', 'Profit & Loss')
    },
    {
      id: 'rep_balance_sheet',
      category: 'Report',
      title: 'Balance Sheet',
      subtitle: 'Schedule III / ICAI & T-format Statement of Assets and Liabilities',
      shortcut: 'B',
      icon: Scale,
      action: () => openView('balanceSheet', 'Balance Sheet')
    },
    {
      id: 'rep_ratio_cashflow',
      category: 'Report',
      title: 'Ratio Analysis & Cash Flow',
      subtitle: 'Current/Quick ratios, GP/NP margins, Working Capital & monthly cash flow',
      shortcut: 'Q',
      icon: BarChart3,
      action: () => openView('ratioAndCashFlow', 'Ratio & Cash Flow')
    },
    {
      id: 'rep_stock_hub',
      category: 'Report',
      title: 'Stock Hub',
      subtitle: 'Stock summary, godowns, batches, BOM, stock vouchers and price lists in one tab',
      icon: Package,
      action: () => openView('stockHub', 'Stock Hub')
    },
    {
      id: 'rep_sales_hub',
      category: 'Report',
      title: 'Sales Hub',
      subtitle: 'Sales invoices, quotations, orders, credit notes, receipts, customer outstanding and Sales Register in one tab',
      icon: FileText,
      action: () => openView('salesHub', 'Sales Hub')
    },
    {
      id: 'rep_accounts_hub',
      category: 'Report',
      title: 'Accounts Hub',
      subtitle: 'Day Book, ledger vouchers, Trial Balance, Profit and Loss, Balance Sheet, fixed assets, reconciliation and Year-End CA Pack in one place',
      icon: BookOpen,
      action: () => openView('accountsHub', 'Accounts Hub')
    },
    {
      id: 'rep_tax_hub',
      category: 'Report',
      title: 'Tax and Compliance Hub',
      subtitle: 'GST returns, blocked ITC, statutory updates, TDS and tax, banking and partners in one place',
      icon: FileText,
      action: () => openView('taxHub', 'Tax and Compliance Hub')
    },
    {
      id: 'rep_data_hub',
      category: 'Report',
      title: 'Data and Settings Hub',
      subtitle: 'Backup and restore, import and migration, AI Plugin Studio, voice entry and settings in one place',
      icon: Settings,
      action: () => openView('dataHub', 'Data and Settings Hub')
    },
    {
      id: 'rep_purchase_hub',
      category: 'Report',
      title: 'Purchase Hub',
      subtitle: 'Purchase bills, bill scanning, orders, debit notes, payments, supplier outstanding and Purchase Register in one tab',
      icon: FileText,
      action: () => openView('purchaseHub', 'Purchase Hub')
    },
    {
      id: 'rep_stock_summary',
      category: 'Report',
      title: 'Stock Summary',
      subtitle: 'Inventory valuation, stock group quantities, rates and values',
      shortcut: 'S',
      icon: Package,
      action: () => openView('stockSummary', 'Stock Summary')
    },
    {
      id: 'rep_stock_ageing_margin',
      category: 'Report',
      title: 'Stock Ageing, Item Profitability & Godowns',
      subtitle: '0-30-60-90+ ageing, Sales vs COGS margin, godown valuation & registers',
      icon: Package,
      action: () => openView('inventoryHub', 'Inventory Management Hub', { initialTab: 'reports' })
    },
    {
      id: 'rep_gst_summary',
      category: 'Report',
      title: 'GST Returns and Audit',
      subtitle: 'GSTR-1, GSTR-3B, GSTR-2B reconciliation and GST health checks',
      shortcut: 'G',
      icon: FileCheck,
      action: () => openView('gstHub', 'GST Returns')
    },
    {
      id: 'rep_exception_reports',
      category: 'Report',
      title: 'Exception Reports',
      subtitle: 'Negative Stock, Negative Ledgers, Overdue Bills & Missing HSN',
      shortcut: 'X',
      icon: AlertTriangle,
      action: () => openView('exceptionReports', 'Exception Reports')
    },
    {
      id: 'rep_edit_log',
      category: 'Report',
      title: 'Audit Trail & Edit Log',
      subtitle: 'Companies Act 3(1) version history & hash chain verification',
      icon: History,
      action: () => openView('editLog')
    },
    {
      id: 'rep_cash_book',
      category: 'Report',
      title: 'Cash Book',
      subtitle: 'Cash receipts, payments and running balance',
      icon: BookOpen,
      action: () => openView('universalReport', 'Cash Book', { reportId: 'cash_book' })
    },
    {
      id: 'rep_bank_book',
      category: 'Report',
      title: 'Bank Book',
      subtitle: 'Bank ledger deposits, withdrawals and clearing balance',
      icon: BookOpen,
      action: () => openView('universalReport', 'Bank Book', { reportId: 'bank_book' })
    },
    {
      id: 'rep_receivables',
      category: 'Report',
      title: 'Bills Receivable & Ageing Analysis',
      subtitle: 'Overdue customer invoices bucketed 30-60-90+ days',
      icon: FileSpreadsheet,
      action: () => openView('universalReport', 'Receivables Ageing', { reportId: 'receivables_ageing' })
    },
    {
      id: 'rep_payables',
      category: 'Report',
      title: 'Bills Payable & Ageing Analysis',
      subtitle: 'Supplier balances due for payment by due date',
      icon: FileSpreadsheet,
      action: () => openView('universalReport', 'Payables Ageing', { reportId: 'payables_ageing' })
    },
    {
      id: 'rep_bills_outstanding',
      category: 'Report',
      title: 'Bills Outstanding (Bill-by-Bill)',
      subtitle: 'Open New Ref & Advance bills minus Agst Ref settlements',
      icon: FileSpreadsheet,
      action: () => openView('billsOutstanding', 'Bills Outstanding')
    },
    {
      id: 'rep_cost_centres',
      category: 'Report',
      title: 'Cost Centre Summary',
      subtitle: 'Expenses & revenues broken down by branch, project or department',
      icon: BarChart3,
      action: () => openView('universalReport', 'Cost Centre Summary', { reportId: 'cost_centre_summary' })
    },
    {
      id: 'rep_partners_capital',
      category: 'Report',
      title: "Partners' Capital Accounts Note",
      subtitle: 'Partnership profit sharing, interest, remuneration and drawings schedule',
      icon: FileText,
      action: () => openView('capitalNote', "Partners' Capital Note")
    },

    // Utilities
    {
      id: 'util_xml',
      category: 'Utility',
      title: 'Legacy XML Migration & CSV',
      subtitle: 'Export/Import previous accounting software XML files',
      shortcut: 'U',
      icon: Database,
      action: () => { setActiveView('xmlMigration'); closeModal(); }
    },
    {
      id: 'util_configure',
      category: 'Utility',
      title: 'F12 Configure',
      subtitle: 'Voucher entry mode, auto-narration, Dr/Cr labels & printing preferences',
      shortcut: keyHint('f12_configure'),
      icon: SlidersHorizontal,
      action: () => {
        if (openTab) openTab('configure', 'Configure');
        else setActiveView('configure');
        closeModal();
      }
    },
    {
      id: 'util_plugins',
      category: 'Utility',
      title: 'F11 Plugins & Features',
      subtitle: 'Thermal POS receipts, WhatsApp invoices, columns',
      shortcut: keyHint('f11_features'),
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
    },
    {
      id: 'util_syscheck',
      category: 'Utility',
      title: 'System Diagnostics & Health Check',
      subtitle: 'Verify SQLite connection, schema version, and subsystems',
      shortcut: 'Z',
      icon: Database,
      action: () => {
        if (openTab) openTab('systemCheck', 'System Check');
        else setActiveView('systemCheck');
        closeModal();
      }
    },
    ...(openMasterModal
      ? ([
          { id: 'create_ledger', category: 'Utility', title: 'Create Ledger', subtitle: 'Create a new Customer, Supplier, Bank, Tax or Expense ledger', shortcut: 'Alt+C', icon: FileText, action: () => { closeModal(); openMasterModal('ledger'); } },
          { id: 'create_stock_item', category: 'Utility', title: 'Create Stock Item', subtitle: 'Create a new inventory item with HSN, Unit & Valuation method', icon: Package, action: () => { closeModal(); openMasterModal('stockItem'); } },
          { id: 'create_group', category: 'Utility', title: 'Create Account Group', subtitle: 'Create a new account group or sub-group under Chart of Accounts', icon: FileSpreadsheet, action: () => { closeModal(); openMasterModal('group'); } },
          { id: 'create_stock_group', category: 'Utility', title: 'Create Stock Group', subtitle: 'Create a new stock category/group for Inventory classification', icon: Package, action: () => { closeModal(); openMasterModal('stockGroup'); } }
        ] as SearchOption[])
      : [])
  ];

  const voucherOptions = buildVoucherOptions(openVoucherModal, closeModal);
  const hubOptions = buildHubOptions(openTab, setActiveView, closeModal);
  const entityOptions = buildEntityOptions(ledgers, stockItems, setActiveView, closeModal, openTab);

  const allowPartnersNote = entityType === 'PARTNERSHIP' || entityType === 'LLP';
  const filteredReports = reportAndUtilityOptions.filter(
    (opt) => opt.id !== 'rep_partners_capital' || allowPartnersNote
  );
  const released = filterByReleaseScope([...filteredReports, ...hubOptions]);
  const voucherOptionsReleased = filterByReleaseScope(voucherOptions);
  const entityOptionsReleased = filterByReleaseScope(entityOptions);

  return {
    baseOptions: [...released, ...voucherOptionsReleased],
    allOptions: [...released, ...voucherOptionsReleased, ...entityOptionsReleased]
  };
}
