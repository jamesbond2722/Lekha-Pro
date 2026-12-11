import React from 'react';
import type { StockEntry, Voucher, VoucherEntry } from '../../types';
import { formatPaise, formatQty, parseQty } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';

export interface IndexedStockLine {
  se: StockEntry;
  index: number;
}

interface InvoiceItemsTableProps {
  vch: Voucher;
  indexedLines?: IndexedStockLine[];
  ledgerLines: VoucherEntry[];
  hasStockRows: boolean;
  hasAnyDiscount: boolean;
  showTaxRateColumns?: boolean;
  showTotalsAndTaxes?: boolean;
  continuedNextPage?: boolean;
}

function formatTotalQtyByUnit(stockEntries: StockEntry[]): string {
  const byUnit = new Map<string, number>();
  for (const se of stockEntries) {
    const u = (se.unitSymbol || 'PCS').trim() || 'PCS';
    const qMilli = se.qtyMilli ?? parseQty(se.qty || 0);
    byUnit.set(u, (byUnit.get(u) || 0) + qMilli);
  }
  if (byUnit.size === 0) return '0.00 PCS';
  return Array.from(byUnit.entries())
    .map(([u, milli]) => `${formatQty(milli, 2)} ${u}`)
    .join(' + ');
}

function getPrintTaxRows(vch: Voucher): Array<{ label: string; amountPaise: number }> {
  const taxEntryRows = (vch.entries || [])
    .filter((e) => /\b(cgst|sgst|utgst|igst)\b|central[\s_-]*tax|state[\s_-]*tax|integrated[\s_-]*tax/i.test(e.ledgerName || ''))
    .map((e) => ({ label: e.ledgerName, amountPaise: e.amountPaise }));

  const expectedTaxPaise = (vch.cgstTotalPaise || 0) + (vch.sgstTotalPaise || 0) + (vch.igstTotalPaise || 0);
  const entryTaxSum = taxEntryRows.reduce((s, r) => s + (r.amountPaise || 0), 0);
  if (taxEntryRows.length > 0 && (expectedTaxPaise === 0 || Math.abs(entryTaxSum - expectedTaxPaise) <= 5)) {
    return taxEntryRows;
  }

  const fallback: Array<{ label: string; amountPaise: number }> = [];
  if (vch.isInterState) {
    if ((vch.igstTotalPaise || 0) > 0) fallback.push({ label: 'Integrated Tax (IGST)', amountPaise: vch.igstTotalPaise });
  } else {
    if ((vch.cgstTotalPaise || 0) > 0) fallback.push({ label: 'Central Tax (CGST)', amountPaise: vch.cgstTotalPaise });
    if ((vch.sgstTotalPaise || 0) > 0) fallback.push({ label: 'State Tax (SGST)', amountPaise: vch.sgstTotalPaise });
  }
  return fallback.length > 0 ? fallback : taxEntryRows;
}

export const InvoiceItemsTable: React.FC<InvoiceItemsTableProps> = ({
  vch,
  indexedLines,
  ledgerLines,
  hasStockRows,
  hasAnyDiscount,
  showTaxRateColumns = true,
  showTotalsAndTaxes = true,
  continuedNextPage = false
}) => {
  const { tm } = useTranslation();
  const linesToRender: IndexedStockLine[] =
    indexedLines || (vch.stockEntries || []).map((se, index) => ({ se, index }));
  const totalQtyStr = hasStockRows && vch.stockEntries ? formatTotalQtyByUnit(vch.stockEntries) : '';
  const taxRows = showTotalsAndTaxes && hasStockRows ? getPrintTaxRows(vch) : [];
  const colsBeforeAmount = hasStockRows
    ? 4 + (showTaxRateColumns ? 1 : 0) + (hasAnyDiscount ? 1 : 0)
    : 2;
  const totalColCount = hasStockRows
    ? colsBeforeAmount + 2 + (showTaxRateColumns ? 1 : 0)
    : 4;

  return (
    <div className="border border-black overflow-hidden">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-black/5 border-b border-black text-center font-bold">
            <th className="py-1 px-2 border-r border-black w-8">Sl</th>
            <th className="py-1 px-2.5 border-r border-black text-left">
              {hasStockRows ? 'Description of Goods' : 'Particulars / Description'}
            </th>
            {hasStockRows && (
              <>
                {showTaxRateColumns && <th className="py-1 px-2 border-r border-black">HSN/SAC</th>}
                <th className="py-1 px-2 border-r border-black">Quantity</th>
                <th className="py-1 px-2 border-r border-black">Rate (₹)</th>
                {hasAnyDiscount && <th className="py-1 px-2 border-r border-black">Disc %</th>}
              </>
            )}
            <th className="py-1 px-2 border-r border-black">Amount (₹)</th>
            {hasStockRows && showTaxRateColumns && <th className="py-1 px-2 border-r border-black">Tax %</th>}
            <th className="py-1 px-2">Total (₹)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/40">
          {hasStockRows ? (
            linesToRender.map(({ se, index }) => (
              <tr key={index} className="text-center break-inside-avoid">
                <td className="py-1 px-2 border-r border-black font-mono">{index + 1}</td>
                <td className="py-1 px-2.5 border-r border-black text-left font-semibold">
                  <div>{tm(se.itemName)}</div>
                  {se.batchNo && <div className="text-[10px] font-mono text-black/70">Batch: {se.batchNo}</div>}
                </td>
                {showTaxRateColumns && <td className="py-1 px-2 border-r border-black font-mono">{se.hsnCode}</td>}
                <td className="py-1 px-2 border-r border-black font-mono">
                  {formatQty(se.qtyMilli ?? (se.qty || 0) * 1000)} {tm(se.unitSymbol)}
                </td>
                <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(se.ratePaise, false)}</td>
                {hasAnyDiscount && (
                  <td className="py-1 px-2 border-r border-black font-mono">{se.discountPercent ? `${se.discountPercent}%` : '-'}</td>
                )}
                <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(se.amountPaise, false)}</td>
                {showTaxRateColumns && <td className="py-1 px-2 border-r border-black font-mono">{se.gstRatePercent}%</td>}
                <td className="py-1 px-2 font-mono font-bold text-right">{formatPaise(se.totalPaise, false)}</td>
              </tr>
            ))
          ) : (
            ledgerLines.map((ent, i) => (
              <tr key={i} className="text-center break-inside-avoid">
                <td className="py-1 px-2 border-r border-black font-mono">{i + 1}</td>
                <td className="py-1 px-2.5 border-r border-black text-left font-semibold">{tm(ent.ledgerName)}</td>
                <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(ent.amountPaise, false)}</td>
                <td className="py-1 px-2 font-mono font-bold text-right">{formatPaise(ent.amountPaise, false)}</td>
              </tr>
            ))
          )}

          {showTotalsAndTaxes && hasStockRows && (taxRows.length > 0 || vch.roundOffPaise !== 0) && (
            <>
              <tr className="border-t border-black bg-black/5">
                <td colSpan={colsBeforeAmount} className="py-1 px-2 text-right font-semibold border-r border-black">
                  Item Subtotal
                </td>
                <td className="py-1 px-2 text-right font-mono font-semibold border-r border-black">
                  {formatPaise(vch.subtotalPaise, false)}
                </td>
                {showTaxRateColumns && <td className="py-1 px-2 border-r border-black" />}
                <td className="py-1 px-2 text-right font-mono font-semibold">{formatPaise(vch.subtotalPaise, false)}</td>
              </tr>
              {(vch.charges || []).map((chg, idx) => (
                <tr key={`chg_${chg.id || idx}`}>
                  <td colSpan={colsBeforeAmount} className="py-0.5 px-2 text-right font-medium italic border-r border-black">
                    {chg.amountPaise < 0 ? `Less : ${chg.ledgerName || 'Discount'}` : `Add : ${chg.ledgerName || 'Charge'}`}
                  </td>
                  <td className="py-0.5 px-2 border-r border-black" />
                  {showTaxRateColumns && (
                    <td className="py-0.5 px-2 text-center font-mono text-[10px] border-r border-black">
                      {chg.taxableFlag && chg.gstRateBp ? `${Math.round(chg.gstRateBp / 100)}%` : ''}
                    </td>
                  )}
                  <td className="py-0.5 px-2 text-right font-mono font-semibold">
                    {chg.amountPaise < 0
                      ? `(-)${formatPaise(Math.abs(chg.amountPaise), false)}`
                      : formatPaise(chg.amountPaise, false)}
                  </td>
                </tr>
              ))}
              {taxRows.map((trRow, i) => (
                <tr key={`tax_${i}`}>
                  <td colSpan={colsBeforeAmount} className="py-0.5 px-2 text-right font-semibold italic border-r border-black">
                    {trRow.label}
                  </td>
                  <td className="py-0.5 px-2 border-r border-black" />
                  {showTaxRateColumns && <td className="py-0.5 px-2 border-r border-black" />}
                  <td className="py-0.5 px-2 text-right font-mono font-semibold">{formatPaise(trRow.amountPaise, false)}</td>
                </tr>
              ))}
              {vch.roundOffPaise !== 0 && (
                <tr>
                  <td colSpan={colsBeforeAmount} className="py-0.5 px-2 text-right font-semibold italic border-r border-black">
                    {vch.roundOffPaise < 0 ? 'Less : ROUND OFF' : 'Add : ROUND OFF'}
                  </td>
                  <td className="py-0.5 px-2 border-r border-black" />
                  {showTaxRateColumns && <td className="py-0.5 px-2 border-r border-black" />}
                  <td className="py-0.5 px-2 text-right font-mono font-semibold">
                    {vch.roundOffPaise < 0
                      ? `(-)${formatPaise(Math.abs(vch.roundOffPaise), false)}`
                      : formatPaise(vch.roundOffPaise, false)}
                  </td>
                </tr>
              )}
            </>
          )}
        </tbody>

        {showTotalsAndTaxes ? (
          <tfoot>
            <tr className="border-t-2 border-black font-bold bg-black/5">
              <td colSpan={hasStockRows ? (showTaxRateColumns ? 3 : 2) : 2} className="py-1.5 px-2.5 text-right uppercase border-r border-black">
                Total (Qty &amp; Amount)
              </td>
              {hasStockRows && (
                <td className="py-1.5 px-2 text-center font-mono border-r border-black" data-testid="print-total-qty">
                  {totalQtyStr}
                </td>
              )}
              {hasStockRows && (
                <td colSpan={hasAnyDiscount ? 2 : 1} className="py-1.5 px-2 border-r border-black" />
              )}
              <td className="py-1.5 px-2 text-right font-mono border-r border-black">
                {formatPaise(vch.subtotalPaise, false)}
              </td>
              {hasStockRows && showTaxRateColumns && (
                <td className="py-1.5 px-2 text-center text-[10px] border-r border-black">E. &amp; O.E.</td>
              )}
              <td className="py-1.5 px-2 text-right font-mono">
                {formatPaise(vch.totalAmountPaise)}
              </td>
            </tr>
          </tfoot>
        ) : (
          continuedNextPage && (
            <tfoot>
              <tr className="border-t border-black bg-black/5 text-[11px] italic">
                <td colSpan={totalColCount} className="py-1 px-3 text-right">
                  Continued on next page...
                </td>
              </tr>
            </tfoot>
          )
        )}
      </table>
    </div>
  );
};
