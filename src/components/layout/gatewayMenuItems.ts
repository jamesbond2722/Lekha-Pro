import { 
  PlusCircle, 
  Edit3, 
  Receipt, 
  BookOpen, 
  Users,
  Database
} from 'lucide-react';
import { AppView } from '../../types';
import { buildGatewayReportAndUtilityItems } from './gatewayReportItems';
import { isViewEnabled } from '../../config/releaseScope';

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

export function buildGatewayMenuItems(
  activeView: AppView,
  setActiveView: (view: AppView) => void,
  openVoucherModal: (type: any) => void,
  openMasterModal: (type: any) => void
): GatewayMenuItem[] {
  const masterAndTransactionItems: GatewayMenuItem[] = [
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
      active: activeView === 'masters',
      view: 'masters'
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
      active: activeView === 'partners',
      view: 'partners',
      partnerOnly: true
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
      active: activeView === 'vouchers',
      view: 'vouchers'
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
      active: activeView === 'daybook',
      view: 'daybook'
    },
    {
      keyChar: 'K',
      char: 'K',
      afterChar: 'Banking & BRS',
      title: 'Banking & BRS',
      desc: 'Reconciliation & Cheque Register',
      section: 'Transactions',
      icon: Database,
      action: () => setActiveView('banking'),
      active: activeView === 'banking',
      view: 'banking'
    }
  ];

  const reportItems = buildGatewayReportAndUtilityItems(activeView, setActiveView);
  return [...masterAndTransactionItems, ...reportItems].filter(
    (item) => !item.view || isViewEnabled(item.view)
  );
}
