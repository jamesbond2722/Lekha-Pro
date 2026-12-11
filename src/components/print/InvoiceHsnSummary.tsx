import React, { useEffect, useState } from 'react';
import type { Company, PluginSettings, Voucher } from '../../types';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';
import { getDbBridge } from '../../services/dbBridge';
import { buildDynamicUpiUri } from '../../utils/voucherShareHelper';

export function useInvoiceUpiUri(
  isOpen: boolean,
  vch: Voucher | null,
  activeCompany?: Company | null,
  pluginSettings?: Partial<PluginSettings> | null
): string | null {
  const [upiUri, setUpiUri] = useState<string | null>(null);
  const configuredUpi = (pluginSettings?.companyUpiId || '').trim();
  const upiHandle =
    configuredUpi ||
    (activeCompany?.bankAccountNumber && activeCompany?.bankIfsc
      ? `${activeCompany.bankAccountNumber}@${activeCompany.bankIfsc.slice(0, 4).toLowerCase()}.ifsc.npci`
      : null);

  useEffect(() => {
    let active = true;
    if (!isOpen || !vch || vch.voucherType !== 'Sales' || !upiHandle) {
      setUpiUri(null);
      return;
    }
    const localUri = buildDynamicUpiUri({
      upiId: upiHandle,
      payeeName: activeCompany?.name || 'LekhaPro',
      amountPaise: vch.totalAmountPaise,
      invoiceNo: vch.voucherNumber
    });
    setUpiUri(localUri);

    const db = getDbBridge();
    if (!db?.query) return;
    db.query('banking:generateUpiQr', {
      upiId: upiHandle,
      payeeName: activeCompany?.name || 'LekhaPro',
      amountPaise: vch.totalAmountPaise,
      transactionNote: vch.voucherNumber
    })
      .then((res: string) => { if (active && res) setUpiUri(res); })
      .catch(() => {});
    return () => { active = false; };
  }, [isOpen, vch?.id, vch?.totalAmountPaise, vch?.voucherNumber, upiHandle, activeCompany?.name]);
  return upiUri;
}

export interface HsnSummaryRow {
  hsnCode: string;
  ratePercent: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
}

export function buildInvoiceHsnSummary(vch: Voucher): HsnSummaryRow[] {
  if (!vch.stockEntries || vch.stockEntries.length === 0) return [];
  const map = new Map<string, HsnSummaryRow>();

  for (const se of vch.stockEntries) {
    const hsn = (se.hsnCode || 'N/A').trim() || 'N/A';
    const rate = se.gstRatePercent || 0;
    const key = `${hsn}|${rate}`;
    const storedTax = (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0);
    const hasStoredTax = storedTax > 0 || (rate === 0 && (se.amountPaise || 0) > 0);
    const taxable =
      se.isTaxInclusive && hasStoredTax
        ? Math.max(0, (se.totalPaise || se.amountPaise || 0) - storedTax)
        : (se.amountPaise || 0);
    const lineTax = hasStoredTax ? storedTax : Math.round((taxable * rate) / 100);
    const halfTax = Math.round(lineTax / 2);

    const existing = map.get(key) || {
      hsnCode: hsn,
      ratePercent: rate,
      taxablePaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0
    };
    existing.taxablePaise += taxable;
    if (vch.isInterState) {
      existing.igstPaise += hasStoredTax && (se.igstPaise || 0) > 0 ? se.igstPaise! : lineTax;
      existing.totalTaxPaise += lineTax;
    } else if (hasStoredTax && ((se.cgstPaise || 0) > 0 || (se.sgstPaise || 0) > 0)) {
      existing.cgstPaise += se.cgstPaise || 0;
      existing.sgstPaise += se.sgstPaise || 0;
      existing.totalTaxPaise += storedTax;
    } else {
      existing.cgstPaise += halfTax;
      existing.sgstPaise += lineTax - halfTax;
      existing.totalTaxPaise += lineTax;
    }
    map.set(key, existing);
  }

  const rows = Array.from(map.values());
  const rowTaxSum = rows.reduce((s, r) => s + r.totalTaxPaise, 0);
  const vchTaxTotal = (vch.cgstTotalPaise || 0) + (vch.sgstTotalPaise || 0) + (vch.igstTotalPaise || 0);
  const totalTaxable = rows.reduce((s, r) => s + r.taxablePaise, 0);

  // Fallback for imported invoices that store GST at voucher ledger level with 0% item rates
  if (rowTaxSum === 0 && vchTaxTotal > 0 && totalTaxable > 0 && rows.length > 0) {
    let remCgst = vch.cgstTotalPaise || 0;
    let remSgst = vch.sgstTotalPaise || 0;
    let remIgst = vch.igstTotalPaise || 0;
    rows.forEach((row, idx) => {
      const isLast = idx === rows.length - 1;
      row.cgstPaise = isLast ? remCgst : Math.round(((vch.cgstTotalPaise || 0) * row.taxablePaise) / totalTaxable);
      row.sgstPaise = isLast ? remSgst : Math.round(((vch.sgstTotalPaise || 0) * row.taxablePaise) / totalTaxable);
      row.igstPaise = isLast ? remIgst : Math.round(((vch.igstTotalPaise || 0) * row.taxablePaise) / totalTaxable);
      remCgst -= row.cgstPaise;
      remSgst -= row.sgstPaise;
      remIgst -= row.igstPaise;
      row.totalTaxPaise = row.cgstPaise + row.sgstPaise + row.igstPaise;
      if (row.taxablePaise > 0) {
        row.ratePercent = Math.round(((row.totalTaxPaise * 100) / row.taxablePaise) * 100) / 100;
      }
    });
  }

  return rows;
}

export const InvoiceHsnSummary: React.FC<{ voucher: Voucher }> = ({ voucher }) => {
  const rows = buildInvoiceHsnSummary(voucher);
  if (rows.length === 0) return null;

  const totalTaxable = rows.reduce((s, r) => s + r.taxablePaise, 0);
  const totalCgst = rows.reduce((s, r) => s + r.cgstPaise, 0);
  const totalSgst = rows.reduce((s, r) => s + r.sgstPaise, 0);
  const totalIgst = rows.reduce((s, r) => s + r.igstPaise, 0);
  const totalTax = rows.reduce((s, r) => s + r.totalTaxPaise, 0);

  return (
    <div className="border border-black text-[11px]" data-testid="invoice-hsn-summary">
      <div className="bg-black/10 border-b border-black px-3 py-1 font-bold uppercase text-black">
        HSN / SAC Tax Summary
      </div>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-black bg-black/5 font-bold text-center">
            <th rowSpan={2} className="py-1 px-2 border-r border-black align-middle">HSN/SAC</th>
            <th rowSpan={2} className="py-1 px-2 border-r border-black text-right align-middle">Taxable Value</th>
            {voucher.isInterState ? (
              <th colSpan={2} className="py-0.5 px-2 border-r border-black border-b border-black">IGST</th>
            ) : (
              <>
                <th colSpan={2} className="py-0.5 px-2 border-r border-black border-b border-black">CGST</th>
                <th colSpan={2} className="py-0.5 px-2 border-r border-black border-b border-black">SGST/UTGST</th>
              </>
            )}
            <th rowSpan={2} className="py-1 px-2 text-right align-middle">Total Tax Amount</th>
          </tr>
          <tr className="border-b border-black bg-black/5 font-bold text-center text-[10px]">
            {voucher.isInterState ? (
              <>
                <th className="py-0.5 px-1.5 border-r border-black">Rate</th>
                <th className="py-0.5 px-2 border-r border-black text-right">Amount</th>
              </>
            ) : (
              <>
                <th className="py-0.5 px-1.5 border-r border-black">Rate</th>
                <th className="py-0.5 px-2 border-r border-black text-right">Amount</th>
                <th className="py-0.5 px-1.5 border-r border-black">Rate</th>
                <th className="py-0.5 px-2 border-r border-black text-right">Amount</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/40 font-mono">
          {rows.map((r) => (
            <tr key={`${r.hsnCode}_${r.ratePercent}`}>
              <td className="py-0.5 px-2 border-r border-black">{r.hsnCode}</td>
              <td className="py-0.5 px-2 border-r border-black text-right">{formatPaise(r.taxablePaise, false)}</td>
              {voucher.isInterState ? (
                <>
                  <td className="py-0.5 px-1.5 border-r border-black text-center">{r.ratePercent}%</td>
                  <td className="py-0.5 px-2 border-r border-black text-right">{formatPaise(r.igstPaise, false)}</td>
                </>
              ) : (
                <>
                  <td className="py-0.5 px-1.5 border-r border-black text-center">{r.ratePercent / 2}%</td>
                  <td className="py-0.5 px-2 border-r border-black text-right">{formatPaise(r.cgstPaise, false)}</td>
                  <td className="py-0.5 px-1.5 border-r border-black text-center">{r.ratePercent / 2}%</td>
                  <td className="py-0.5 px-2 border-r border-black text-right">{formatPaise(r.sgstPaise, false)}</td>
                </>
              )}
              <td className="py-0.5 px-2 text-right font-bold">{formatPaise(r.totalTaxPaise, false)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-black bg-black/5 font-mono font-bold">
            <td className="py-1 px-2 border-r border-black uppercase">Total</td>
            <td className="py-1 px-2 border-r border-black text-right">{formatPaise(totalTaxable, false)}</td>
            {voucher.isInterState ? (
              <>
                <td className="py-1 px-1.5 border-r border-black" />
                <td className="py-1 px-2 border-r border-black text-right">{formatPaise(totalIgst, false)}</td>
              </>
            ) : (
              <>
                <td className="py-1 px-1.5 border-r border-black" />
                <td className="py-1 px-2 border-r border-black text-right">{formatPaise(totalCgst, false)}</td>
                <td className="py-1 px-1.5 border-r border-black" />
                <td className="py-1 px-2 border-r border-black text-right">{formatPaise(totalSgst, false)}</td>
              </>
            )}
            <td className="py-1 px-2 text-right">{formatPaise(totalTax, false)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="border-t border-black px-2 py-1 text-[11px] font-sans" data-testid="invoice-tax-words">
        <span className="text-black/70">HSN Tax Amount (in words) : </span>
        <strong className="text-black">{numberToIndianWords(totalTax)}</strong>
      </div>
    </div>
  );
};

export { InvoiceTotalsFooter } from './InvoiceTotalsFooter';
