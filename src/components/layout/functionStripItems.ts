/**
 * The keys on the bottom strip (Design D2.1). Kept as data so a test can prove
 * every key exists in the shortcut file and every key does something.
 */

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
}

export interface StripEntry {
  keyLabel: string;
  label: string;
  onClick: () => void;
  active: boolean;
}

export function buildFunctionStrip(state: StripState, actions: StripActions): StripEntry[] {
  const voucherIs = (type: string) => state.isVoucherOpen && state.voucherType === type;

  return [
    { keyLabel: 'F2', label: 'Date', onClick: actions.openDate, active: false },
    { keyLabel: 'Ctrl+F2', label: 'Period', onClick: actions.openPeriod, active: false },
    { keyLabel: 'F3', label: 'Company', onClick: actions.openCompany, active: false },
    { keyLabel: 'F4', label: 'Contra', onClick: () => actions.openVoucher('Contra'), active: voucherIs('Contra') },
    { keyLabel: 'F5', label: 'Payment', onClick: () => actions.openVoucher('Payment'), active: voucherIs('Payment') },
    { keyLabel: 'F6', label: 'Receipt', onClick: () => actions.openVoucher('Receipt'), active: voucherIs('Receipt') },
    { keyLabel: 'F7', label: 'Journal', onClick: () => actions.openVoucher('Journal'), active: voucherIs('Journal') },
    { keyLabel: 'F8', label: 'Sales', onClick: () => actions.openVoucher('Sales'), active: voucherIs('Sales') },
    { keyLabel: 'F9', label: 'Purchase', onClick: () => actions.openVoucher('Purchase'), active: voucherIs('Purchase') },
    { keyLabel: 'F11', label: 'Features', onClick: actions.openFeatures, active: state.activeView === 'features' },
    { keyLabel: 'F12', label: 'Configure', onClick: actions.openConfigure, active: state.activeView === 'plugins' },
    { keyLabel: 'Esc', label: 'Back', onClick: actions.goHome, active: state.activeView === 'dashboard' }
  ];
}
