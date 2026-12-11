import React from 'react';
import type { Company, Voucher } from '../../types';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';
import { QrCodeSvg } from '../../utils/qrCodeSvg';

interface InvoiceTotalsFooterProps {
  vch: Voucher;
  showBankDetails: boolean;
  activeCompany?: Company | null;
  upiUri: string | null;
  previousBalancePaise?: number | null;
}

/**
 * Bottom totals block for Sales / Purchase / Credit & Debit Notes, with optional
 * Bank/UPI QR details and Tally-style Previous Balance + Current Bill = Net Receivable.
 */
export const InvoiceTotalsFooter: React.FC<InvoiceTotalsFooterProps> = ({
  vch,
  showBankDetails,
  activeCompany,
  upiUri,
  previousBalancePaise = null
}) => {
  const showPrevBox = typeof previousBalancePaise === 'number';
  const netReceivablePaise = (previousBalancePaise || 0) + (vch.totalAmountPaise || 0);

  return (
    <div className="grid grid-cols-2 divide-x divide-black border border-black p-3 text-xs">
      <div>
        <div className="font-bold uppercase text-black/75 mb-1">Amount Chargeable (in words):</div>
        <div className="font-semibold italic text-black">{numberToIndianWords(vch.totalAmountPaise)}</div>
        {activeCompany?.panNumber && (
          <div className="mt-1.5 text-[11px] font-mono">
            Company&apos;s PAN : <strong>{activeCompany.panNumber}</strong>
          </div>
        )}

        {showBankDetails && (
          <div
            data-testid="invoice-bank-qr-block"
            className="mt-2.5 pt-2 border-t border-black/25 flex items-start justify-between gap-3"
          >
            <div>
              <div className="font-bold uppercase text-black/75">Bank Details for NEFT / RTGS / UPI:</div>
              {activeCompany?.bankAccountNumber || activeCompany?.bankName ? (
                <div className="font-mono text-xs space-y-0.5">
                  {activeCompany?.bankName && <div>Bank: <strong>{activeCompany.bankName}</strong></div>}
                  {activeCompany?.bankAccountNumber && <div>A/C No: <strong>{activeCompany.bankAccountNumber}</strong></div>}
                  {activeCompany?.bankIfsc && <div>IFSC: <strong>{activeCompany.bankIfsc}</strong></div>}
                  {upiUri && <div className="text-[10px] opacity-75">Scan QR with GPay / PhonePe / UPI</div>}
                </div>
              ) : (
                <div className="text-xs italic">Bank details not configured in Company Profile.</div>
              )}
            </div>
            {upiUri && <QrCodeSvg value={upiUri} size={76} label="UPI Payment QR Code" />}
          </div>
        )}
      </div>

      <div className="pl-3 space-y-1 font-mono">
        <div className="flex justify-between">
          <span>Taxable Amount:</span>
          <span>{formatPaise(vch.subtotalPaise)}</span>
        </div>
        {vch.isInterState ? (
          <div className="flex justify-between">
            <span>Integrated Tax (IGST):</span>
            <span>{formatPaise(vch.igstTotalPaise)}</span>
          </div>
        ) : (
          <>
            <div className="flex justify-between">
              <span>Central Tax (CGST):</span>
              <span>{formatPaise(vch.cgstTotalPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span>State Tax (SGST):</span>
              <span>{formatPaise(vch.sgstTotalPaise)}</span>
            </div>
          </>
        )}
        {vch.roundOffPaise !== 0 && (
          <div className="flex justify-between">
            <span>Round Off:</span>
            <span>{vch.roundOffPaise > 0 ? '+' : ''}{formatPaise(vch.roundOffPaise)}</span>
          </div>
        )}
        <div className="flex justify-between pt-1 border-t-2 border-black text-sm font-bold">
          <span>Total Amount (INR):</span>
          <span>{formatPaise(vch.totalAmountPaise)}</span>
        </div>

        {showPrevBox && (
          <div data-testid="invoice-previous-balance" className="pt-1.5 mt-1.5 border-t border-black/30 space-y-0.5 text-[11px]">
            <div className="flex justify-between text-black/80">
              <span>Previous Balance:</span>
              <span>
                {formatPaise(Math.abs(previousBalancePaise!))} {previousBalancePaise! >= 0 ? 'Dr' : 'Cr'}
              </span>
            </div>
            <div className="flex justify-between font-bold text-black">
              <span>Net Balance After Bill:</span>
              <span>
                {formatPaise(Math.abs(netReceivablePaise))} {netReceivablePaise >= 0 ? 'Dr' : 'Cr'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
