import React, { useMemo, useState } from 'react';
import { Columns3, Download, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import {
  buildColumnarRegister,
  exportColumnarRegisterExcel,
  type ColumnarLedgerMeta,
  type ColumnarVoucherLike
} from '../../shared/columnarRegisterEngine';

interface ColumnarRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  vouchers: ColumnarVoucherLike[];
  ledgers: ColumnarLedgerMeta[];
  fromDate?: string;
  toDate?: string;
  defaultVoucherType?: string;
}

export const ColumnarRegisterModal: React.FC<ColumnarRegisterModalProps> = ({
  isOpen,
  onClose,
  vouchers,
  ledgers,
  fromDate,
  toDate,
  defaultVoucherType = 'ALL'
}) => {
  const [vchType, setVchType] = useState<string>(defaultVoucherType);
  const [includeGstin, setIncludeGstin] = useState(true);
  const [includePan, setIncludePan] = useState(false);
  const [includeState, setIncludeState] = useState(true);
  const [includeRefNo, setIncludeRefNo] = useState(true);
  const [includeNarration, setIncludeNarration] = useState(false);

  const result = useMemo(
    () =>
      buildColumnarRegister(vouchers, ledgers, {
        voucherTypeFilter: vchType,
        includeGstin,
        includePan,
        includeState,
        includeRefNo,
        includeNarration
      }),
    [vouchers, ledgers, vchType, includeGstin, includePan, includeState, includeRefNo, includeNarration]
  );

  const handleExportExcel = async () => {
    await exportColumnarRegisterExcel(result, {
      reportTitle: vchType === 'ALL' ? 'DayBook_Columnar' : `${vchType}_Columnar_Register`,
      fromDate,
      toDate,
      includeGstin,
      includePan,
      includeState,
      includeRefNo,
      includeNarration
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Audit Columnar Register (F8)"
      maxWidthClass="max-w-7xl"
      panelClassName="rounded-lg h-[88vh]"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      header={
        <div className="px-4 py-3 bg-surface-subtle border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Columns3 className="w-4 h-4 text-accent" />
            <div>
              <h2 className="text-base font-bold text-fg">Audit Columnar Register (F8)</h2>
              <p className="text-xs text-fg-muted">
                {result.rows.length} voucher(s) · {result.ledgerColumns.length} ledger/tax column(s) · Pivot-ready Excel export
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void handleExportExcel()} className="lp-btn-primary text-xs">
              <Download className="w-3.5 h-3.5" />
              <span>Export Pivot-Ready Excel (.xlsx)</span>
            </button>
            <button type="button" onClick={onClose} aria-label="Close Columnar Register" className="p-1.5 rounded text-fg-muted hover:text-fg hover:bg-surface">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      }
    >
      <div className="px-4 py-2 bg-app border-b border-line flex flex-wrap items-center gap-3 text-xs">
        <label className="inline-flex items-center gap-1.5">
          <span className="text-fg-muted font-semibold">Type:</span>
          <select value={vchType} onChange={(e) => setVchType(e.target.value)} className="rounded border border-line bg-surface px-2 py-1 text-fg">
            <option value="ALL">All Vouchers</option>
            <option value="Sales">Sales</option>
            <option value="Purchase">Purchase</option>
            <option value="Receipt">Receipt</option>
            <option value="Payment">Payment</option>
            <option value="Journal">Journal</option>
            <option value="Credit Note">Credit Note</option>
            <option value="Debit Note">Debit Note</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={includeGstin} onChange={(e) => setIncludeGstin(e.target.checked)} /> GSTIN</label>
        <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={includePan} onChange={(e) => setIncludePan(e.target.checked)} /> PAN</label>
        <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={includeState} onChange={(e) => setIncludeState(e.target.checked)} /> State</label>
        <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={includeRefNo} onChange={(e) => setIncludeRefNo(e.target.checked)} /> Ref No</label>
        <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={includeNarration} onChange={(e) => setIncludeNarration(e.target.checked)} /> Narration</label>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-xs text-left border-collapse lp-num">
          <thead className="sticky top-0 z-10 bg-surface-subtle border-b border-line text-fg-secondary">
            <tr>
              <th className="p-2 whitespace-nowrap">Date</th>
              <th className="p-2 whitespace-nowrap">Type</th>
              <th className="p-2 whitespace-nowrap">Vch #</th>
              <th className="p-2 whitespace-nowrap">Party</th>
              {includeGstin && <th className="p-2 whitespace-nowrap">GSTIN</th>}
              {includePan && <th className="p-2 whitespace-nowrap">PAN</th>}
              {includeState && <th className="p-2 whitespace-nowrap">State</th>}
              {includeRefNo && <th className="p-2 whitespace-nowrap">Ref #</th>}
              <th className="p-2 text-right whitespace-nowrap text-accent">Gross Total</th>
              {result.ledgerColumns.map((col) => (
                <th key={col} className="p-2 text-right whitespace-nowrap">{col}</th>
              ))}
              {includeNarration && <th className="p-2 whitespace-nowrap">Narration</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {result.rows.map((r) => (
              <tr key={r.id} className="lp-table-row hover:bg-row-hover">
                <td className="p-2 whitespace-nowrap">{formatDateToDisplay(r.date)}</td>
                <td className="p-2 whitespace-nowrap">{r.voucherType}</td>
                <td className="p-2 whitespace-nowrap font-mono">{r.voucherNumber}</td>
                <td className="p-2 whitespace-nowrap font-medium text-fg">{r.partyName}</td>
                {includeGstin && <td className="p-2 whitespace-nowrap font-mono text-fg-muted">{r.gstin || '—'}</td>}
                {includePan && <td className="p-2 whitespace-nowrap font-mono text-fg-muted">{r.pan || '—'}</td>}
                {includeState && <td className="p-2 whitespace-nowrap text-fg-muted">{r.state || '—'}</td>}
                {includeRefNo && <td className="p-2 whitespace-nowrap font-mono text-fg-muted">{r.referenceNo || '—'}</td>}
                <td className="p-2 text-right font-semibold text-fg whitespace-nowrap">{formatPaise(r.grossTotalPaise, false)}</td>
                {result.ledgerColumns.map((col) => (
                  <td key={col} className="p-2 text-right whitespace-nowrap text-fg-secondary">
                    {r.ledgerAmountsPaise[col] ? formatPaise(r.ledgerAmountsPaise[col], false) : ''}
                  </td>
                ))}
                {includeNarration && <td className="p-2 max-w-[200px] truncate text-fg-muted">{r.narration || '—'}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 z-10 bg-surface-subtle border-t-2 border-line-strong font-bold">
            <tr>
              <td colSpan={4 + (includeGstin ? 1 : 0) + (includePan ? 1 : 0) + (includeState ? 1 : 0) + (includeRefNo ? 1 : 0)} className="p-2 text-fg">
                Grand Total ({result.rows.length} Vouchers)
              </td>
              <td className="p-2 text-right text-accent">{formatPaise(result.grossTotalPaise)}</td>
              {result.ledgerColumns.map((col) => (
                <td key={col} className="p-2 text-right text-fg">{formatPaise(result.columnTotalsPaise[col] || 0, false)}</td>
              ))}
              {includeNarration && <td className="p-2" />}
            </tr>
          </tfoot>
        </table>
      </div>
    </ModalShell>
  );
};
