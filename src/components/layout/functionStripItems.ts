/**
 * The keys on the bottom strip (Design D2.1). Kept as data so a test can prove
 * every key exists in the shortcut file and every key does something.
 */

import { isReportView } from '../../shortcuts/reportViewScopes';
import { comboFor, keyHint } from '../../shortcuts/shortcutHints';

export interface StripState {
  activeView: string;
  isVoucherOpen: boolean;
  voucherType: string;
}

export interface StripActions {
  openDate: () => void;
  openPeriod: () => void;
  openCompany: () => void;
  openVoucher: (type: string) => void;
  openFeatures: () => void;
  openConfigure: () => void;
  goHome: () => void;
  toggleDetailed?: () => void;
  changeView?: () => void;
  openMultiFilter?: () => void;
  printReport?: () => void;
  exportReport?: () => void;
  saveVoucher?: () => void;
}

export interface StripEntry {
  keyLabel: string;
  label: string;
  onClick: () => void;
  active: boolean;
}

export function buildFunctionStrip(state: StripState, actions: StripActions): StripEntry[] {
  const isVoucherScreen = state.isVoucherOpen || state.activeView === 'vouchers';
  const isHome = state.activeView === 'dashboard' && !state.isVoucherOpen;

  if (isVoucherScreen) {
    const vt = state.voucherType;
    const v = (keyLabel: string, label: string, type: string) => ({
      keyLabel,
      label,
      onClick: () => actions.openVoucher(type),
      active: vt === type
    });
    return [
      { keyLabel: comboFor('f2_date') || 'F2', label: 'Date', onClick: actions.openDate, active: false },
      v(comboFor('f4_contra') || 'F4', 'Contra', 'Contra'),
      v(comboFor('f5_payment') || 'F5', 'Payment', 'Payment'),
      v(comboFor('f6_receipt') || 'F6', 'Receipt', 'Receipt'),
      v(comboFor('f7_journal') || 'F7', 'Journal', 'Journal'),
      v(comboFor('f8_sales') || 'F8', 'Sales', 'Sales'),
      v(comboFor('f9_purchase') || 'F9', 'Purchase', 'Purchase'),
      v(comboFor('alt_f5_debit_note') || 'Alt+F5', 'Debit Note', 'Debit Note'),
      v(comboFor('alt_f6_credit_note') || 'Alt+F6', 'Credit Note', 'Credit Note'),
      { keyLabel: comboFor('voucher_save') || 'Ctrl+A', label: 'Save', onClick: actions.saveVoucher ?? (() => {}), active: false },
      { keyLabel: comboFor('f12_configure') || 'F12', label: 'Configure', onClick: actions.openConfigure, active: false },
      { keyLabel: 'Esc', label: 'Back', onClick: actions.goHome, active: false }
    ];
  }

  if (isHome) {
    return [
      { keyLabel: keyHint('f4_contra'), label: 'Contra', onClick: () => actions.openVoucher('Contra'), active: false },
      { keyLabel: keyHint('f5_payment'), label: 'Payment', onClick: () => actions.openVoucher('Payment'), active: false },
      { keyLabel: keyHint('f6_receipt'), label: 'Receipt', onClick: () => actions.openVoucher('Receipt'), active: false },
      { keyLabel: keyHint('f7_journal'), label: 'Journal', onClick: () => actions.openVoucher('Journal'), active: false },
      { keyLabel: keyHint('f8_sales'), label: 'Sales', onClick: () => actions.openVoucher('Sales'), active: false },
      { keyLabel: keyHint('f9_purchase'), label: 'Purchase', onClick: () => actions.openVoucher('Purchase'), active: false },
      { keyLabel: keyHint('f11_features'), label: 'Features', onClick: actions.openFeatures, active: false },
      { keyLabel: keyHint('f12_configure'), label: 'Configure', onClick: actions.openConfigure, active: false }
    ];
  }

  if (isReportView(state.activeView)) {
    return [
      { keyLabel: keyHint('ctrl_f2_period'), label: 'Period', onClick: actions.openPeriod, active: false },
      { keyLabel: comboFor('report_toggle_detailed') || 'Alt+F1', label: 'Detailed', onClick: () => actions.toggleDetailed?.(), active: false },
      { keyLabel: keyHint('ctrl_h_mode'), label: 'Change View', onClick: () => actions.changeView?.(), active: false },
      { keyLabel: keyHint('report_multi_filter'), label: 'Filter', onClick: () => actions.openMultiFilter?.(), active: false },
      { keyLabel: keyHint('alt_p_print'), label: 'Print', onClick: () => actions.printReport?.(), active: false },
      { keyLabel: keyHint('alt_e_export'), label: 'Export', onClick: () => actions.exportReport?.(), active: false },
      { keyLabel: keyHint('f11_features'), label: 'Features', onClick: actions.openFeatures, active: false },
      { keyLabel: keyHint('f12_configure'), label: 'Configure', onClick: actions.openConfigure, active: false },
      { keyLabel: 'Esc', label: 'Back', onClick: actions.goHome, active: false }
    ];
  }

  return [
    { keyLabel: keyHint('ctrl_f2_period'), label: 'Period', onClick: actions.openPeriod, active: false },
    { keyLabel: keyHint('f11_features'), label: 'Features', onClick: actions.openFeatures, active: state.activeView === 'features' },
    { keyLabel: keyHint('f12_configure'), label: 'Configure', onClick: actions.openConfigure, active: state.activeView === 'configure' },
    { keyLabel: 'Esc', label: 'Back', onClick: actions.goHome, active: false }
  ];
}
