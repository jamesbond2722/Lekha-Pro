import React from 'react';
import type { ResolvedHubEntry } from './hubTypes';
import { VoucherTypeRegisterSection } from './VoucherTypeRegisterSection';
import { BillsOutstandingView } from '../reports/BillsOutstandingView';
import { DayBookView } from '../reports/DayBookView';
import { ScanBillView } from '../scan/ScanBillView';

/** Draws the right-hand pane for the Sales and Purchase hubs. A target with no screen shows an error, never a blank. */
export function renderTradeHubTarget({ entry }: ResolvedHubEntry): React.ReactNode {
  const t = entry.target;
  switch (t.kind) {
    case 'voucherRegister':
      return <VoucherTypeRegisterSection types={t.types} />;
    case 'billsOutstanding':
      return <BillsOutstandingView initialTab={t.side} embedded />;
    case 'dayBookType':
      return <DayBookView initialVoucherType={t.voucherType} embedded />;
    case 'view':
      if (t.view === 'scanBill') return <ScanBillView />;
      break;
  }
  return <div role="alert" className="p-4 text-xs text-danger">This section has no screen wired to it: {entry.label}</div>;
}
