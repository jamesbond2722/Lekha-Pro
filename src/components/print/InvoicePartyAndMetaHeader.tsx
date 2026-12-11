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
  partyLedger?: any;
}

export const InvoicePartyAndMetaHeader: React.FC<InvoicePartyAndMetaHeaderProps> = ({
  vch,
  meta,
  activeCompany,
  copyLabel,
  taxInvoiceHeading,
  buyerHeading,
  showConsigneeOverride,
  showEmptyDispatchBoxes = false,
  partyLedger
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
      <div className="border-b border-black pb-1.5 mb-1.5 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-black uppercase tracking-wider">{taxInvoiceHeading}</span>
            {meta.kind === 'taxInvoice' && (
              <span data-testid="invoice-copy-label" className="text-[11px] font-semibold text-black/80 uppercase">
                ({copyLabel})
              </span>
            )}
            {vch.isReverseCharge && (
              <span data-testid="invoice-rcm-badge" className="text-[10px] font-bold uppercase px-1.5 py-0.5 border border-black">
                Subject to Reverse Charge
              </span>
            )}
          </div>
          {(() => {
            const isCancelled = Boolean(vch.isCancelled) || String((vch as any).einvoiceStatus || '').toUpperCase() === 'CANCELLED';
            const signedQr = String((vch as any).irnQrCode || '').trim();
            const hasIrn = Boolean(String(vch.irn || '').trim());
            const isDraftOrProforma = vch.voucherType === 'Quotation' || vch.voucherType === 'Proforma Invoice' || Boolean(vch.isOptional);
            const showIrnPending = !hasIrn && !signedQr && !isDraftOrProforma && meta.kind === 'taxInvoice';

            if (!hasIrn && !signedQr && !isCancelled && !showIrnPending) return null;
            return (
              <div className="space-y-1">
                {isCancelled && (
                  <span data-testid="einvoice-cancelled-mark" className="inline-block border-2 border-black px-2 py-0.5 text-xs font-black uppercase tracking-widest">
                    CANCELLED
                  </span>
                )}
                {showIrnPending && (
                  <span data-testid="einvoice-irn-pending-mark" className="inline-block border border-black px-2 py-0.5 text-[10px] font-bold uppercase">
                    IRN pending
                  </span>
                )}
                {(hasIrn || vch.irnAckNo || vch.irnAckDate) && (
                  <div data-testid="einvoice-irn-header-block" className="text-[10px] font-mono break-all space-y-0.5">
                    {hasIrn && <div>IRN: <strong>{vch.irn}</strong></div>}
                    <div className="flex flex-wrap gap-3">
                      {vch.irnAckNo && <span>Ack No.: <strong>{vch.irnAckNo}</strong></span>}
                      {vch.irnAckDate && <span>Ack Date: <strong>{vch.irnAckDate}</strong></span>}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {(() => {
          const signedQr = String((vch as any).irnQrCode || '').trim();
          const qrValue = signedQr || (vch.irn ? String(vch.irn).trim() : '');
          if (!qrValue) return null;
          return (
            <div data-testid="einvoice-qr-box" className="shrink-0 flex flex-col items-center">
              <QrCodeSvg value={qrValue} size={76} label="Signed e-Invoice QR Code" />
              <span className="text-[8px] font-mono mt-0.5">{signedQr ? 'Signed QR' : 'IRN QR'}</span>
            </div>
          );
        })()}
      </div>

      <div className="grid grid-cols-2 border border-black text-[11px]">
        {/* Left: Seller + Consignee (Ship to) + Buyer (Bill to) */}
        <div className="border-r border-black divide-y divide-black">
          <div className="p-2">
            <h1 className="text-sm font-black uppercase tracking-wide">{getCompanyDisplayName(activeCompany)}</h1>
            {activeCompany?.address && <p className="text-[11px] text-black/80">{activeCompany.address}</p>}
            {(activeCompany?.city || activeCompany?.pinCode) && (
              <p className="text-[10px] font-mono text-black/80">
                {activeCompany?.city ? `${activeCompany.city}` : ''}
                {activeCompany?.city && activeCompany?.pinCode ? ' - ' : ''}
                {activeCompany?.pinCode ? `PIN ${activeCompany.pinCode}` : ''}
              </p>
            )}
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
                {(partyLedger?.address || partyLedger?.city || partyLedger?.pinCode) && (
                  <div className="text-[10px]">
                    {[
                      partyLedger?.address,
                      partyLedger?.city,
                      partyLedger?.pinCode ? `PIN ${partyLedger.pinCode}` : ''
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                )}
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

          {vch.referenceNo && (meta.kind === 'creditDebitNote' || !dispatchCells.some((c) => c.value === vch.referenceNo)) && (
            <div data-testid="invoice-original-ref" className="p-1.5 border-t border-black text-[10px] font-mono">
              <span className="text-black/70">Original Ref / Invoice: </span>
              <strong>{vch.referenceNo}</strong>
              {vch.referenceDate ? ` (${formatDateToDisplay(vch.referenceDate)})` : ''}
            </div>
          )}

          {vch.ewayBillNo && (
            <div data-testid="invoice-eway-block" className="p-1.5 border-t border-black text-[10px] font-mono">
              <span>E-Way Bill No.: <strong>{vch.ewayBillNo}</strong></span>
              {vch.ewayBillDate && <span className="ml-2">Date: <strong>{vch.ewayBillDate}</strong></span>}
              {vch.ewayValidUpto && <span className="ml-2">Valid Upto: <strong>{vch.ewayValidUpto.slice(0, 16).replace('T', ' ')} IST</strong></span>}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
