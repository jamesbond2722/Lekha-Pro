import { 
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
import { GatewayMenuItem } from './gatewayMenuItems';
import { isViewEnabled } from '../../config/releaseScope';

export function buildGatewayReportAndUtilityItems(
  activeView: AppView,
  setActiveView: (view: AppView) => void
): GatewayMenuItem[] {
  const items: GatewayMenuItem[] = [
    {
      keyChar: 'B',
      char: 'B',
      afterChar: 'alance Sheet',
      title: 'Balance Sheet',
      desc: 'ICAI Non-Corporate Vertical / T-View',
      section: 'Reports',
      icon: Scale,
      action: () => setActiveView('balanceSheet'),
      active: activeView === 'balanceSheet',
      view: 'balanceSheet'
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
      active: activeView === 'pnl',
      view: 'pnl'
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
      active: activeView === 'trialBalance',
      view: 'trialBalance'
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
      view: 'stockSummary',
      featureFlag: 'inventory'
    },
    {
      keyChar: 'H',
      char: 'H',
      afterChar: 'ub: GST Returns',
      title: 'GST Returns Hub',
      desc: 'GSTR-1, GSTR-3B & 2B Match',
      section: 'Reports',
      icon: FileCheck,
      action: () => setActiveView('gstHub'),
      active: activeView === 'gstHub',
      view: 'gstHub'
    },
    {
      keyChar: 'X',
      char: 'X',
      afterChar: 'TDS & Tax Center',
      title: 'TDS & Tax Center',
      desc: 'Challan 281 & Advance Tax',
      section: 'Reports',
      icon: FileSpreadsheet,
      action: () => setActiveView('taxCenter'),
      active: activeView === 'taxCenter',
      view: 'taxCenter'
    },
    {
      keyChar: 'M',
      char: 'M',
      afterChar: 'Compliance Calendar',
      title: 'Compliance Calendar',
      desc: 'Statutory Due Dates & Status',
      section: 'Reports',
      icon: Calendar,
      action: () => setActiveView('compliance'),
      active: activeView === 'compliance',
      view: 'compliance'
    },
    {
      keyChar: 'W',
      char: 'W',
      afterChar: 'arehouse & Batches',
      title: 'Warehouse & Batches',
      desc: 'Advanced Inventory & Godowns',
      section: 'Reports',
      icon: Package,
      action: () => setActiveView('inventoryHub'),
      active: activeView === 'inventoryHub',
      view: 'inventoryHub'
    },
    {
      keyChar: 'E',
      char: 'E',
      afterChar: 'ducational Trust / DCB',
      title: 'School / Trust DCB',
      desc: 'Student Fees & 80G Donations',
      section: 'Reports',
      icon: Users,
      action: () => setActiveView('institution'),
      active: activeView === 'institution',
      view: 'institution'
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
      active: activeView === 'capitalNote',
      view: 'capitalNote'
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
      active: activeView === 'editLog',
      view: 'editLog'
    },
    {
      keyChar: 'F',
      char: 'F',
      afterChar: 'eatures (F11)',
      title: 'Company Features',
      desc: 'Industry modules, GST, TDS, DCB',
      section: 'Utilities & Plugins',
      icon: SlidersHorizontal,
      action: () => setActiveView('features'),
      active: activeView === 'features',
      view: 'features'
    },
    {
      keyChar: 'R',
      char: 'R',
      afterChar: 'estore & Backup',
      title: 'Backup & Restore',
      desc: 'Atomic .lekhabak Archive Hub',
      section: 'Utilities & Plugins',
      icon: Database,
      action: () => setActiveView('backupRestore'),
      active: activeView === 'backupRestore',
      view: 'backupRestore'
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
      active: activeView === 'xmlMigration',
      view: 'xmlMigration'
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
      active: activeView === 'yearEndClosing',
      view: 'yearEndClosing'
    }
  ];

  return items.filter((item) => !item.view || isViewEnabled(item.view));
}
