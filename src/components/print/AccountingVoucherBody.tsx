import React from 'react';
import { Company, Voucher } from '../../types';
import {
  formatDateToDisplay,
  formatPaise,
  numberToIndianWords
} from '../../utils/formatters';
import { VoucherPrintMeta } from './printDocumentConfig';
import { useTranslation } from '../../i18n/LanguageContext';
import { sortEntriesDebitFirst } from '../vouchers/voucherGridHelpers';

interface AccountingVoucherBodyProps {
  voucher: Voucher;
  meta: VoucherPrintMeta;
  company: Company | null;
  showDeclarationAndSignatory?: boolean;
  previousBalancePaise?: number | null;
}

/**
 * Printable double-entry voucher format for Contra, Payment, Receipt, and Journal.
 * Shows clear Paid From / Received Into summary alongside full Dr/Cr ledger rows.
 */
export const AccountingVoucherBody: React.FC<AccountingVoucherBodyProps> = ({
  voucher,
  meta,
  company,
  showDeclarationAndSignatory = true,
  previousBalancePaise = null
}) => {
  const { tm } = useTranslation();
  const drEntries = voucher.entries.filter((e) => e.type === 'Dr');
  const crEntries = voucher.entries.filter((e) => e.type === 'Cr');
  const totalDr = drEntries.reduce((acc, e) => acc + e.amountPaise, 0);
  const totalCr = crEntries.reduce((acc, e) => acc + e.amountPaise, 0);
  const primaryAccountSummary =
    voucher.voucherType === 'Payment'
      ? drEntries.map((e) => tm(e.ledgerName)).join(', ')
      : voucher.voucherType === 'Receipt'
        ? crEntries.map((e) => tm(e.ledgerName)).join(', ')
        : voucher.voucherType === 'Contra'
          ? `${crEntries.map((e) => tm(e.ledgerName)).join(', ')} → ${drEntries.map((e) => tm(e.ledgerName)).join(', ')}`
          : tm(voucher.partyName || voucher.entries[0]?.ledgerName || '') || '-';

  const throughAccount =
    voucher.voucherType === 'Payment'
      ? crEntries.map((e) => tm(e.ledgerName)).join(', ')
      : voucher.voucherType === 'Receipt'
        ? drEntries.map((e) => tm(e.ledgerName)).join(', ')
        : null;

  return (
    <div id="print-area" className="p-6 overflow-y-auto font-sans text-xs bg-white text-black">
      <div className="border-2 border-black p-5 space-y-4">
        {/* Company & Document Title Header */}
        <div className="flex justify-between items-start border-b border-black pb-3">
          <div>
            <h1 className="text-lg font-black uppercase tracking-wide">{company?.name}</h1>
            {company?.address && <p className="text-xs opacity-75 max-w-md">{company.address}</p>}
            <div className="text-xs font-mono mt-1 space-x-2">
              {company?.state && (
                <span>
                  State: <strong>{company.state}{company?.stateCode ? ` (${company.stateCode})` : ''}</strong>
                </span>
              )}
              {company?.gstin && <span>GSTIN: <strong>{company.gstin}</strong></span>}
            </div>
          </div>

          <div className="text-right">
            <div className="text-sm font-black uppercase tracking-wider border-2 border-black px-3 py-1 inline-block bg-black/5">
              {meta.heading}
            </div>
            <div className="text-xs opacity-70 mt-1 uppercase">{meta.subHeading}</div>
          </div>
        </div>

        {/* Summary Metadata Grid */}
        <div className="grid grid-cols-2 divide-x divide-black border-b border-black pb-3">
          <div className="pr-3 space-y-1">
            <div className="text-xs font-bold uppercase opacity-75">{meta.partyLabel}</div>
            <div className="text-sm font-bold">{voucher.partyName ? tm(voucher.partyName) : primaryAccountSummary || '-'}</div>
            {throughAccount && (
              <div className="text-xs opacity-75">
                {voucher.voucherType === 'Payment' ? 'Paid From' : voucher.voucherType === 'Receipt' ? 'Received Into' : 'Through'}:{' '}
                <span className="font-semibold">{throughAccount}</span>
              </div>
            )}
            {typeof previousBalancePaise === 'number' && (
              <div className="text-[11px] font-mono opacity-80">
                Prev Balance: {formatPaise(Math.abs(previousBalancePaise))} {previousBalancePaise >= 0 ? 'Dr' : 'Cr'}
              </div>
            )}
          </div>

          <div className="pl-3 space-y-1 font-mono text-xs">
            <div className="flex justify-between">
              <span className="opacity-70">{meta.numberLabel}</span>
              <strong>{voucher.voucherNumber}</strong>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">{meta.dateLabel}</span>
              <strong>{formatDateToDisplay(voucher.date)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">{meta.refLabel}</span>
              <span>{voucher.referenceNo || 'None'}</span>
            </div>
          </div>
        </div>

        {/* Particulars Dr / Cr Table */}
        <div className="border border-black overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-black/5 border-b border-black font-bold">
                <th className="py-1.5 px-2 border-r border-black w-8 text-center">#</th>
                <th className="py-1.5 px-3 border-r border-black">Particulars (Account Ledger)</th>
                <th className="py-1.5 px-2 border-r border-black w-16 text-center">Dr/Cr</th>
                <th className="py-1.5 px-3 border-r border-black text-right w-32">Debit (₹)</th>
                <th className="py-1.5 px-3 text-right w-32">Credit (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/40">
              {sortEntriesDebitFirst(voucher.entries).map((ent, idx) => (
                <tr key={ent.id || idx}>
                  <td className="py-1.5 px-2 border-r border-black text-center font-mono">{idx + 1}</td>
                  <td className="py-1.5 px-3 border-r border-black font-semibold">{tm(ent.ledgerName)}</td>
                  <td className="py-1.5 px-2 border-r border-black text-center font-mono font-bold">{ent.type}</td>
                  <td className="py-1.5 px-3 border-r border-black text-right font-mono">
                    {ent.type === 'Dr' ? formatPaise(ent.amountPaise, false) : ''}
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono">
                    {ent.type === 'Cr' ? formatPaise(ent.amountPaise, false) : ''}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-black font-bold bg-black/5">
                <td colSpan={3} className="py-1.5 px-3 text-right uppercase border-r border-black">
                  Total (INR):
                </td>
                <td className="py-1.5 px-3 text-right font-mono border-r border-black">
                  {formatPaise(totalDr || voucher.totalAmountPaise)}
                </td>
                <td className="py-1.5 px-3 text-right font-mono">
                  {formatPaise(totalCr || voucher.totalAmountPaise)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Amount in Words & Narration */}
        <div className="border border-black p-3 space-y-2">
          <div>
            <span className="font-bold uppercase opacity-75">Amount in Words: </span>
            <span className="font-semibold italic">{numberToIndianWords(voucher.totalAmountPaise)}</span>
          </div>
          {voucher.narration && (
            <div className="pt-1 border-t border-black/25">
              <span className="font-bold uppercase opacity-75">Narration: </span>
              <span>{voucher.narration}</span>
            </div>
          )}
        </div>

        {showDeclarationAndSignatory && (
          <div className="grid grid-cols-3 gap-6 pt-8 text-xs text-center font-bold">
            <div>
              <div className="h-10" />
              <div className="border-t border-black pt-1">Prepared By</div>
            </div>
            <div>
              <div className="h-10" />
              <div className="border-t border-black pt-1">
                {voucher.voucherType === 'Payment' ? "Receiver's Signature" : 'Checked By'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold mb-1">For {company?.name}</div>
              <div className="h-6" />
              <div className="border-t border-black pt-1">Authorised Signatory</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
