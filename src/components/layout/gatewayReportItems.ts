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
import { GATEWAY_REPORT_HOTKEY_SPECS } from './gatewayReportHotkeySpecs';
import { executeGatewayTarget } from './gatewayHotkeySpecs';

const REPORT_ICONS: Record<string, any> = {
  gw_balance_sheet: Scale,
  gw_pnl: BarChart3,
  gw_trial_balance: FileSpreadsheet,
  gw_ledger_vouchers: FileSpreadsheet,
  gw_stock_summary: Package,
  gw_gst_summary: FileCheck,
  gw_bills_outstanding: FileSpreadsheet,
  gw_cost_summary: PieChart,
  gw_tax_center: FileSpreadsheet,
  gw_compliance: Calendar,
  gw_warehouse: Package,
  gw_institution: Users,
  gw_capital_note: PieChart,
  gw_ratio_cash_flow: BarChart3,
  gw_edit_log: History,
  gw_features: SlidersHorizontal,
  gw_backup_restore: Database,
  gw_utilities: Database,
  gw_year_end: Calendar
};

export function buildGatewayReportAndUtilityItems(
  activeView: AppView,
  setActiveView: (view: AppView) => void,
  openTab?: (view: AppView, customTitle?: string, metadata?: any) => void
): GatewayMenuItem[] {
  const deps = {
    openMasterModal: () => {},
    openVoucherModal: () => {},
    setActiveView,
    openTab
  };
  const items: GatewayMenuItem[] = GATEWAY_REPORT_HOTKEY_SPECS.map((spec) => ({
    keyChar: spec.keyChar,
    beforeChar: spec.beforeChar,
    char: spec.char,
    afterChar: spec.afterChar,
    title: spec.title,
    desc: spec.desc,
    section: spec.section,
    icon: REPORT_ICONS[spec.id] || FileSpreadsheet,
    action: () => executeGatewayTarget(spec.target, deps),
    active: spec.target.kind === 'view' ? activeView === spec.view : spec.view === activeView && spec.action !== 'gw_cost_summary',
    featureFlag: spec.featureFlag,
    view: spec.view,
    partnerOnly: spec.partnerOnly
  }));

  return items.filter((item) => !item.view || isViewEnabled(item.view));
}
