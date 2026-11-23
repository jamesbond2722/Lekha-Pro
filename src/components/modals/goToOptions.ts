import { AppView } from '../../context/AppContext';
import { VoucherType, Ledger, StockItem } from '../../types';
import { 
  FileSpreadsheet, BarChart3, Scale, Package, FileCheck, BookOpen, 
  SlidersHorizontal, Database, FileText, History, Calendar, Lock 
} from 'lucide-react';
import { buildVoucherOptions, buildEntityOptions, buildHubOptions } from './goToEntityOptions';
import { isViewEnabled } from '../../config/releaseScope';

/** Which screen each Go-To entry opens. Entries whose screen is outside the
 * current release are removed, so Alt+G can never reach a mock screen. */
const OPTION_VIEW: Record<string, AppView> = {
  rep_daybook: 'daybook',
  rep_trial_balance: 'trialBalance',
  rep_pnl: 'pnl',
  rep_balance_sheet: 'balanceSheet',
  rep_stock_summary: 'stockSummary',
  rep_gst_summary: 'gstSummary',
  rep_edit_log: 'editLog',
  rep_cash_book: 'universalReport',
  rep_bank_book: 'universalReport',
  rep_receivables: 'universalReport',
  rep_payables: 'universalReport',
  rep_partners_capital: 'capitalNote',
  util_xml: 'xmlMigration',
  util_plugins: 'plugins',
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

function filterByReleaseScope(options: SearchOption[]): SearchOption[] {
  return options.filter((opt) => {
    const view = OPTION_VIEW[opt.id];
    return !view || isViewEnabled(view);
  });
}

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
}: GoToBuilderParams) {
  const reportAndUtilityOptions: SearchOption[] = [
    // Reports
    {
      id: 'rep_daybook',
      category: 'Report',
      title: 'Day Book',
      subtitle: 'Chronological list of all vouchers passed today or in period',
      shortcut: 'D',
      icon: BookOpen,
      action: () => {
        if (openTab) openTab('daybook', 'Day Book');
        else setActiveView('daybook');
        closeModal();
      }
    },
    {
      id: 'rep_trial_balance',
      category: 'Report',
      title: 'Trial Balance',
      subtitle: 'Summary of ledger debit and credit balances with Dr == Cr check',
      shortcut: 'T',
      icon: Scale,
      action: () => {
        if (openTab) openTab('trialBalance', 'Trial Balance');
        else setActiveView('trialBalance');
        closeModal();
      }
    },
    {
      id: 'rep_pnl',
      category: 'Report',
      title: 'Profit & Loss A/c',
      subtitle: 'Income statement, gross profit, indirect expenses and net profit',
      shortcut: 'P',
      icon: BarChart3,
      action: () => {
        if (openTab) openTab('pnl', 'Profit & Loss');
        else setActiveView('pnl');
        closeModal();
      }
    },
    {
      id: 'rep_balance_sheet',
      category: 'Report',
      title: 'Balance Sheet',
      subtitle: 'Schedule III / ICAI & T-format Statement of Assets and Liabilities',
      shortcut: 'B',
      icon: Scale,
      action: () => {
        if (openTab) openTab('balanceSheet', 'Balance Sheet');
        else setActiveView('balanceSheet');
        closeModal();
      }
    },
    {
      id: 'rep_stock_summary',
      category: 'Report',
      title: 'Stock Summary',
      subtitle: 'Inventory valuation, stock group quantities, rates and values',
      shortcut: 'S',
      icon: Package,
      action: () => {
        if (openTab) openTab('stockSummary', 'Stock Summary');
        else setActiveView('stockSummary');
        closeModal();
      }
    },
    {
      id: 'rep_gst_summary',
      category: 'Report',
      title: 'GST Summary & Returns Hub',
      subtitle: 'GSTR-1, GSTR-3B tax summary, outward supplies and ITC',
      shortcut: 'G',
      icon: FileCheck,
      action: () => {
        if (openTab) openTab('gstSummary', 'GST Summary');
        else setActiveView('gstSummary');
        closeModal();
      }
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
      subtitle: 'Supplier balances due for payment by due date',
      icon: FileSpreadsheet,
      action: () => {
        if (openTab) openTab('universalReport', 'Payables Ageing', { reportId: 'payables_ageing' });
        else setActiveView('universalReport');
        closeModal();
      }
    },
    {
      id: 'rep_partners_capital',
      category: 'Report',
      title: "Partners' Capital Accounts Note",
      subtitle: 'Partnership profit sharing, interest, remuneration and drawings schedule',
      icon: FileText,
      action: () => {
        if (openTab) openTab('capitalNote', "Partners' Capital Note");
        else setActiveView('capitalNote');
        closeModal();
      }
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
    }
  ];

  const voucherOptions = buildVoucherOptions(openVoucherModal, closeModal);
  const hubOptions = buildHubOptions(openTab, setActiveView, closeModal);
  const entityOptions = buildEntityOptions(ledgers, stockItems, setActiveView, closeModal);

  const released = filterByReleaseScope([...reportAndUtilityOptions, ...hubOptions]);
  const voucherOptionsReleased = filterByReleaseScope(voucherOptions);
  const entityOptionsReleased = filterByReleaseScope(entityOptions);

  return {
    baseOptions: [...released, ...voucherOptionsReleased],
    allOptions: [...released, ...voucherOptionsReleased, ...entityOptionsReleased]
  };
}
