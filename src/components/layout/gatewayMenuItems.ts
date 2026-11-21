import { 
  PlusCircle, 
  Edit3, 
  Receipt, 
  BookOpen, 
  FileSpreadsheet, 
  BarChart3, 
  Scale, 
  Package, 
  FileCheck, 
  Database, 
  SlidersHorizontal,
  Users,
  PieChart,
  History,
  Calendar
} from 'lucide-react';
import { AppView } from '../../types';

export interface GatewayMenuItem {
  keyChar: string;
  beforeChar?: string;
  char: string;
  afterChar?: string;
  title: string;
  desc: string;
  section: string;
  icon: any;
  action: () => void;
  active?: boolean;
  featureFlag?: string;
}

export function buildGatewayMenuItems(
  activeView: AppView,
  setActiveView: (view: AppView) => void,
  openVoucherModal: (type: any) => void,
  openMasterModal: (type: any) => void
): GatewayMenuItem[] {
  return [
    // Masters
    {
      keyChar: 'C',
      char: 'C',
      afterChar: 'reate Master',
      title: 'Create Master',
      desc: 'Ledgers, Stock Items, Units',
      section: 'Masters',
      icon: PlusCircle,
      action: () => openMasterModal('ledger')
    },
    {
      keyChar: 'A',
      char: 'A',
      afterChar: 'lter Masters',
      title: 'Alter Masters',
      desc: 'Chart of Accounts Tree & Groups',
      section: 'Masters',
      icon: Edit3,
      action: () => setActiveView('masters'),
      active: activeView === 'masters'
    },
    {
      keyChar: 'P',
      char: 'P',
      afterChar: 'artners Master',
      title: 'Partners & Capital',
      desc: 'Profit sharing & Capital Accounts',
      section: 'Masters',
      icon: Users,
      action: () => setActiveView('partners'),
      active: activeView === 'partners'
    },

    // Transactions
    {
      keyChar: 'V',
      char: 'V',
      afterChar: 'ouchers Form',
      title: 'Vouchers Entry',
      desc: 'Sales, Purchase, Cash, Bank, JV',
      section: 'Transactions',
      icon: Receipt,
      action: () => openVoucherModal('Payment'),
      active: activeView === 'vouchers'
    },
    {
      keyChar: 'D',
      char: 'D',
      afterChar: 'ay Book',
      title: 'Day Book Register',
      desc: 'Chronological Vouchers Register',
      section: 'Transactions',
      icon: BookOpen,
      action: () => setActiveView('daybook'),
      active: activeView === 'daybook'
    },

    // Reports
    {
      keyChar: 'B',
      char: 'B',
      afterChar: 'alance Sheet',
      title: 'Balance Sheet',
      desc: 'ICAI Non-Corporate Vertical / T-View',
      section: 'Reports',
      icon: Scale,
      action: () => setActiveView('balanceSheet'),
      active: activeView === 'balanceSheet'
    },
    {
      keyChar: 'I',
      char: 'P',
      afterChar: '&L Statement',
      title: 'Profit & Loss A/c',
      desc: 'Operating Revenues & Expenses',
      section: 'Reports',
      icon: BarChart3,
      action: () => setActiveView('pnl'),
      active: activeView === 'pnl'
    },
    {
      keyChar: 'T',
      char: 'T',
      afterChar: 'rial Balance',
      title: 'Trial Balance',
      desc: 'Debit / Credit Verification',
      section: 'Reports',
      icon: FileSpreadsheet,
      action: () => setActiveView('trialBalance'),
      active: activeView === 'trialBalance'
    },
    {
      keyChar: 'S',
      char: 'S',
      afterChar: 'tock Summary',
      title: 'Stock Summary',
      desc: 'Inventory Qty & Valuation',
      section: 'Reports',
      icon: Package,
      action: () => setActiveView('stockSummary'),
      active: activeView === 'stockSummary',
      featureFlag: 'inventory'
    },
    {
      keyChar: 'G',
      char: 'G',
      afterChar: 'ST Summary',
      title: 'GST Summary',
      desc: 'GSTR-1 / 3B Tax Breakdown',
      section: 'Reports',
      icon: FileCheck,
      action: () => setActiveView('gstSummary'),
      active: activeView === 'gstSummary',
      featureFlag: 'gst'
    },
    {
      keyChar: 'N',
      char: 'C',
      afterChar: 'apital Accounts Note',
      title: "Partners' Capital Note",
      desc: 'ICAI partner movements & tie-out',
      section: 'Reports',
      icon: PieChart,
      action: () => setActiveView('capitalNote'),
      active: activeView === 'capitalNote'
    },
    {
      keyChar: 'L',
      char: 'E',
      afterChar: 'dit Log / Audit Trail',
      title: 'Edit Log (Audit Trail)',
      desc: 'Companies Act 3(1) version history',
      section: 'Reports',
      icon: History,
      action: () => setActiveView('editLog'),
      active: activeView === 'editLog'
    },

    // Utilities & Features
    {
      keyChar: 'F',
      char: 'F',
      afterChar: 'eatures (F11)',
      title: 'Company Features',
      desc: 'Industry modules, GST, TDS, DCB',
      section: 'Utilities & Plugins',
      icon: SlidersHorizontal,
      action: () => setActiveView('features'),
      active: activeView === 'features'
    },
    {
      keyChar: 'U',
      char: 'U',
      afterChar: 'tilities / XML',
      title: 'Utilities / XML',
      desc: 'Tally XML Import/Export',
      section: 'Utilities & Plugins',
      icon: Database,
      action: () => setActiveView('xmlMigration'),
      active: activeView === 'xmlMigration'
    },
    {
      keyChar: 'Y',
      char: 'Y',
      afterChar: 'ear-End Closing',
      title: 'Year-End Closing',
      desc: 'FY rollover & Balance Sheet forward',
      section: 'Utilities & Plugins',
      icon: Calendar,
      action: () => setActiveView('yearEndClosing'),
      active: activeView === 'yearEndClosing'
    }
  ];
}
