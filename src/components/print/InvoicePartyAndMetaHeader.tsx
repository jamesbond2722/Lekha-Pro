import React from 'react';
import type { Company, Voucher } from '../../types';
import { formatDateToDisplay } from '../../utils/formatters';
import type { VoucherPrintMeta } from './printDocumentConfig';
import { getVisibleDispatchCells, type DispatchMetaCell } from './invoiceOutputConfig';
import { extractCashBuyerFromVoucher } from '../../shared/cashBuyerHelper';
import { getCompanyDisplayName } from '../../utils/companyDisplay';
import { QrCodeSvg } from '../../utils/qrCodeSvg';

interface InvoicePartyAndMetaHeaderProps {
  vch: Voucher;
  meta: VoucherPrintMeta;
  activeCompany?: Company | null;
  copyLabel: string;
  taxInvoiceHeading: string;
  buyerHeading: string;
  showConsigneeOverride?: boolean;
  showEmptyDispatchBoxes?: boolean;
}

export const InvoicePartyAndMetaHeader: React.FC<InvoicePartyAndMetaHeaderProps> = ({
  vch,
  meta,
  activeCompany,
  copyLabel,
  taxInvoiceHeading,
  buyerHeading,
  showConsigneeOverride,
  showEmptyDispatchBoxes = false
}) => {
  const cashBuyer = extractCashBuyerFromVoucher(vch);
  const partyDisplay = cashBuyer?.name || vch.partyName || (meta.kind === 'taxInvoice' ? 'Cash Sale / Counter Customer' : 'Party Account');
  const partyState = vch.partyState || activeCompany?.state || '';
  const partyStateCode = vch.partyStateCode || activeCompany?.stateCode || '';
  const partyGstin = cashBuyer?.gstin || vch.partyGstin || 'Unregistered';
  const showConsignee = meta.kind === 'taxInvoice' && (showConsigneeOverride !== undefined ? showConsigneeOverride : true);
  const dispatchCells = getVisibleDispatchCells(vch, meta.refLabel, partyState, showEmptyDispatchBoxes);
  const cellPairs: DispatchMetaCell[][] = [];
  for (let i = 0; i < dispatchCells.length; i += 2) {
    cellPairs.push(dispatchCells.slice(i, i + 2));
  }

  return (
    <>
      <div className="text-center border-b border-black pb-1 mb-1">
        <div className="text-sm font-black uppercase tracking-wider">{taxInvoiceHeading}</div>
        {meta.kind === 'taxInvoice' && (
          <div className="text-[11px] text-black/75 uppercase">{copyLabel}</div>
        )}
      </div>

      <div className="grid grid-cols-2 border border-black text-[11px]">
        {/* Left: Seller + Consignee (Ship to) + Buyer (Bill to) */}
        <div className="border-r border-black divide-y divide-black">
          <div className="p-2">
            <h1 className="text-sm font-black uppercase tracking-wide">{getCompanyDisplayName(activeCompany)}</h1>
            {activeCompany?.address && <p className="text-[11px] text-black/80">{activeCompany.address}</p>}
            <div className="font-mono mt-0.5 space-y-0.5">
              {activeCompany?.gstin && <div>GSTIN/UIN: <strong>{activeCompany.gstin}</strong></div>}
              {(activeCompany?.state || activeCompany?.stateCode) && (
                <div>
                  State Name : <strong>{activeCompany.state}</strong>
                  {activeCompany.stateCode ? `, Code : ${activeCompany.stateCode}` : ''}
                </div>
              )}
              {activeCompany?.panNumber && <div>PAN: <strong>{activeCompany.panNumber}</strong></div>}
            </div>
          </div>

          {showConsignee && (
            <div className="p-2 space-y-0.5" data-testid="invoice-consignee-block">
              <div className="text-[10px] font-bold uppercase text-black/75">Consignee (Ship to)</div>
              <div className="font-bold text-xs">{partyDisplay}</div>
              <div className="text-black/80">
                State Name : {partyState}{partyStateCode ? `, Code : ${partyStateCode}` : ''}
              </div>
              <div className="font-mono">GSTIN/UIN : {partyGstin}</div>
            </div>
          )}

          <div className="p-2 space-y-0.5" data-testid="invoice-buyer-block">
            <div className="text-[10px] font-bold uppercase text-black/75">
              {showConsignee ? `Buyer (Bill to) · ${buyerHeading}` : buyerHeading}
            </div>
            <div className="font-bold text-xs">{partyDisplay}</div>
            <div className="text-black/80">
              State Name : {partyState}{partyStateCode ? `, Code : ${partyStateCode}` : ''}
            </div>
            <div className="font-mono">GSTIN/UIN : {partyGstin}</div>
          </div>
        </div>

        {/* Right: Adaptive Commercial & Dispatch Metadata Grid */}
        <div className="divide-y divide-black" data-testid="invoice-dispatch-grid">
          <div className="grid grid-cols-2 divide-x divide-black">
            <div className="p-1.5">
              <div className="text-[10px] text-black/70">{meta.numberLabel}</div>
              <div className="font-bold font-mono">{vch.voucherNumber}</div>
            </div>
            <div className="p-1.5">
              <div className="text-[10px] text-black/70">{meta.dateLabel}</div>
              <div className="font-bold font-mono">{formatDateToDisplay(vch.date)}</div>
            </div>
          </div>

          {cellPairs.map((pair, pairIdx) => (
            <div key={pairIdx} className={`grid ${pair.length === 2 ? 'grid-cols-2 divide-x divide-black' : 'grid-cols-1'}`}>
              {pair.map((cell) => (
                <div key={cell.label} className="p-1.5">
                  <div className="text-[10px] text-black/70">{cell.label}</div>
                  <div className="font-mono">{cell.value}</div>
                </div>
              ))}
            </div>
          ))}

          {vch.irn && (
            <div className="p-1.5 flex items-center justify-between gap-2 text-[10px] break-all font-mono">
              <div>
                <div>IRN: <strong>{vch.irn}</strong></div>
                {vch.irnAckNo && <div>Ack: <strong>{vch.irnAckNo}</strong></div>}
              </div>
              <QrCodeSvg value={(vch as any).irnQrCode || vch.irn} size={52} label="e-Invoice IRN QR" />
            </div>
          )}
        </div>
      </div>
    </>
  );
};
