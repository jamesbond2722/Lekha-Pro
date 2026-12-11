import { AppView, VoucherType } from '../../types';
import { ShortcutDef } from '../../shortcuts/shortcutTypes';
import { isViewEnabled } from '../../config/releaseScope';
import { GATEWAY_REPORT_HOTKEY_SPECS } from './gatewayReportHotkeySpecs';

export type GatewayActionTarget =
  | { kind: 'masterChooser' }
  | { kind: 'voucher'; voucherType: VoucherType }
  | { kind: 'view'; view: AppView }
  | { kind: 'tab'; view: AppView; tabTitle: string; metadata?: Record<string, unknown> };

export interface GatewayHotkeySpec {
  id: string;
  action: string;
  keyChar: string;
  beforeChar?: string;
  char: string;
  afterChar?: string;
  title: string;
  desc: string;
  section: 'Masters' | 'Transactions' | 'Reports' | 'Utilities';
  shortcutLabel: string;
  shortcutDesc: string;
  view?: AppView;
  featureFlag?: string;
  partnerOnly?: boolean;
  target: GatewayActionTarget;
}

export const GATEWAY_MAIN_HOTKEY_SPECS: GatewayHotkeySpec[] = [
  {
    id: 'gw_c',
    action: 'gw_create',
    keyChar: 'C',
    char: 'C',
    afterChar: 'reate Master',
    title: 'Create Master',
    desc: 'Account Groups, Ledgers, Stock & Units',
    section: 'Masters',
    shortcutLabel: 'Create Master',
    shortcutDesc: 'Create ledger or stock item',
    target: { kind: 'masterChooser' }
  },
  {
    id: 'gw_a',
    action: 'gw_alter',
    keyChar: 'A',
    char: 'A',
    afterChar: 'lter Masters',
    title: 'Alter Masters',
    desc: 'Account Groups, Ledgers & Stock Tree',
    section: 'Masters',
    shortcutLabel: 'Alter Masters',
    shortcutDesc: 'Open Chart of Accounts / Masters list',
    view: 'masters',
    target: { kind: 'view', view: 'masters' }
  },
  {
    id: 'gw_h',
    action: 'gw_chart_of_accounts',
    keyChar: 'H',
    beforeChar: 'C',
    char: 'h',
    afterChar: 'art of Accounts',
    title: 'Chart of Accounts',
    desc: 'Expandable Groups, Sub-groups & Ledgers Tree',
    section: 'Masters',
    shortcutLabel: 'Chart of Accounts',
    shortcutDesc: 'Open Chart of Accounts group tree',
    view: 'masters',
    target: { kind: 'tab', view: 'masters', tabTitle: 'Chart of Accounts', metadata: { mastersTab: 'groupSummary' } }
  },
  {
    id: 'gw_q',
    action: 'gw_partners',
    keyChar: 'Q',
    beforeChar: 'Partner E',
    char: 'q',
    afterChar: 'uity',
    title: 'Partners & Capital',
    desc: 'Profit sharing & Capital Accounts',
    section: 'Masters',
    shortcutLabel: 'Partner Equity',
    shortcutDesc: 'Open partners and capital accounts',
    view: 'partners',
    partnerOnly: true,
    target: { kind: 'view', view: 'partners' }
  },
  {
    id: 'gw_v',
    action: 'gw_vouchers',
    keyChar: 'V',
    char: 'V',
    afterChar: 'ouchers Form',
    title: 'Vouchers Entry',
    desc: 'Sales, Purchase, Cash, Bank, JV',
    section: 'Transactions',
    shortcutLabel: 'Vouchers Entry',
    shortcutDesc: 'Open new sales voucher entry',
    view: 'vouchers',
    target: { kind: 'voucher', voucherType: 'Sales' }
  },
  {
    id: 'gw_d',
    action: 'gw_daybook',
    keyChar: 'D',
    char: 'D',
    afterChar: 'ay Book',
    title: 'Day Book Register',
    desc: 'Chronological Vouchers Register',
    section: 'Transactions',
    shortcutLabel: 'Day Book',
    shortcutDesc: 'Open chronological transaction register',
    view: 'daybook',
    target: { kind: 'view', view: 'daybook' }
  },
  {
    id: 'gw_k',
    action: 'gw_banking',
    keyChar: 'K',
    beforeChar: 'Ban',
    char: 'k',
    afterChar: 'ing & BRS',
    title: 'Banking & BRS',
    desc: 'Reconciliation & Cheque Register',
    section: 'Transactions',
    shortcutLabel: 'Banking & BRS',
    shortcutDesc: 'Open banking and bank reconciliation',
    view: 'banking',
    target: { kind: 'view', view: 'banking' }
  }
];

export const GATEWAY_HOTKEY_SPECS: GatewayHotkeySpec[] = [
  ...GATEWAY_MAIN_HOTKEY_SPECS,
  ...GATEWAY_REPORT_HOTKEY_SPECS
];

export const GATEWAY_SHORTCUTS_FROM_SPECS: ShortcutDef[] = GATEWAY_HOTKEY_SPECS.map((spec) => ({
  id: spec.id,
  action: spec.action,
  keyCombo: spec.keyChar,
  label: spec.shortcutLabel,
  description: spec.shortcutDesc,
  category: 'Gateway',
  scope: 'gateway',
  key: spec.keyChar.toLowerCase(),
  allowInInputs: false
}));

export function executeGatewayTarget(
  target: GatewayActionTarget,
  deps: {
    openMasterModal: (type: 'chooser') => void;
    openVoucherModal: (type: VoucherType) => void;
    setActiveView: (view: AppView) => void;
    openTab?: (view: AppView, customTitle?: string, metadata?: Record<string, unknown>) => void;
  },
  voucherForMenu: VoucherType = 'Sales'
): void {
  if (target.kind === 'masterChooser') {
    deps.openMasterModal('chooser');
    return;
  }
  if (target.kind === 'voucher') {
    deps.openVoucherModal(voucherForMenu);
    return;
  }
  if (target.kind === 'tab') {
    if (deps.openTab) {
      if (target.metadata !== undefined) {
        deps.openTab(target.view, target.tabTitle, target.metadata);
      } else {
        deps.openTab(target.view, target.tabTitle);
      }
    } else {
      deps.setActiveView(target.view);
    }
    return;
  }
  deps.setActiveView(target.view);
}

export function buildGatewayShortcutHandlers(deps: {
  anyModalOpen: boolean;
  openMasterModal: (type: 'chooser') => void;
  openVoucherModal: (type: VoucherType) => void;
  setActiveView: (view: AppView) => void;
  openTab?: (view: AppView, customTitle?: string, metadata?: Record<string, unknown>) => void;
}): Record<string, () => void> {
  const handlers: Record<string, () => void> = {};
  for (const spec of GATEWAY_HOTKEY_SPECS) {
    handlers[spec.action] = () => {
      if (deps.anyModalOpen) return;
      if (spec.view && !isViewEnabled(spec.view)) return;
      executeGatewayTarget(spec.target, deps, 'Sales');
    };
  }
  return handlers;
}
