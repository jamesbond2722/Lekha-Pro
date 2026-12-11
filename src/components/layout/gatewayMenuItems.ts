import {
  PlusCircle,
  Edit3,
  FolderTree,
  Receipt,
  BookOpen,
  Users,
  Database
} from 'lucide-react';
import { AppView } from '../../types';
import { buildGatewayReportAndUtilityItems } from './gatewayReportItems';
import { isViewEnabled } from '../../config/releaseScope';
import { GATEWAY_MAIN_HOTKEY_SPECS, executeGatewayTarget } from './gatewayHotkeySpecs';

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
  /** Screen opened by this item; hidden when the release scope disables it. */
  view?: AppView;
  /** Shown only for organisation types that keep partner records. */
  partnerOnly?: boolean;
}

const MAIN_ICONS: Record<string, any> = {
  gw_create: PlusCircle,
  gw_alter: Edit3,
  gw_chart_of_accounts: FolderTree,
  gw_partners: Users,
  gw_vouchers: Receipt,
  gw_daybook: BookOpen,
  gw_banking: Database
};

export function buildGatewayMenuItems(
  activeView: AppView,
  setActiveView: (view: AppView) => void,
  openVoucherModal: (type: any) => void,
  openMasterModal: (type: any) => void,
  openTab?: (view: AppView, customTitle?: string, metadata?: any) => void
): GatewayMenuItem[] {
  const deps = { openMasterModal, openVoucherModal, setActiveView, openTab };

  const masterAndTransactionItems: GatewayMenuItem[] = GATEWAY_MAIN_HOTKEY_SPECS.map((spec) => ({
    keyChar: spec.keyChar,
    beforeChar: spec.beforeChar,
    char: spec.char,
    afterChar: spec.afterChar,
    title: spec.title,
    desc: spec.desc,
    section: spec.section,
    icon: MAIN_ICONS[spec.id] || PlusCircle,
    action: () => executeGatewayTarget(spec.target, deps, 'Payment'),
    active: spec.view && spec.action !== 'gw_chart_of_accounts' ? activeView === spec.view : undefined,
    featureFlag: spec.featureFlag,
    view: spec.view,
    partnerOnly: spec.partnerOnly
  }));

  const reportItems = buildGatewayReportAndUtilityItems(activeView, setActiveView, openTab);
  return [...masterAndTransactionItems, ...reportItems].filter(
    (item) => !item.view || isViewEnabled(item.view)
  );
}
