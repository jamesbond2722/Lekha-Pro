import React from 'react';
import { Scale, Search } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { GstComparisonResult } from '../../../electron/engine/gst/gstReconciliationEngine';

interface GstAuditComparisonCardProps {
  comparison?: GstComparisonResult | null;
  onOpenVarianceDrilldown?: () => void;
}

export const GstAuditComparisonCard: React.FC<GstAuditComparisonCardProps> = ({
  comparison,
  onOpenVarianceDrilldown,
}) => {
  if (!comparison) return null;
  const { outward, inward } = comparison;
  const taxableDiff = outward.booksTaxablePaise - outward.gstr1TaxablePaise;
  const taxDiff = outward.booksTaxPaise - outward.gstr1TaxPaise;
  const hasOutDiff = taxableDiff !== 0 || taxDiff !== 0;

  return (
    <div className="bg-surface border border-line rounded p-4 shadow space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-accent" />
          <h4 className="font-bold uppercase text-fg">
            Books vs Return Summary (GSTR-1 / GSTR-3B / GSTR-2B)
          </h4>
        </div>
        <div className="flex items-center gap-2">
          {hasOutDiff ? (
            <>
              <span className="text-warning font-semibold tabular-nums">
                Taxable diff: {formatPaise(taxableDiff)} | Tax diff: {formatPaise(taxDiff)}
              </span>
              {onOpenVarianceDrilldown && (
                <button
                  type="button"
                  onClick={onOpenVarianceDrilldown}
                  className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1"
                >
                  <Search className="w-3.5 h-3.5" /> Inspect Vouchers
                </button>
              )}
            </>
          ) : (
            <span className="text-success font-semibold">Books = GSTR-1 Matched</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <table className="w-full border border-line rounded text-left">
          <thead className="bg-app text-fg-muted border-b border-line">
            <tr>
              <th className="p-2">Outward Sales Comparison</th>
              <th className="p-2 text-right">Taxable</th>
              <th className="p-2 text-right">GST Tax</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            <tr>
              <td className="p-2 font-semibold">Books (Sales - Credit Notes)</td>
              <td className="p-2 text-right">{formatPaise(outward.booksTaxablePaise)}</td>
              <td className="p-2 text-right">{formatPaise(outward.booksTaxPaise)}</td>
            </tr>
            <tr>
              <td className="p-2 font-semibold">GSTR-1 Statement Total</td>
              <td className="p-2 text-right">{formatPaise(outward.gstr1TaxablePaise)}</td>
              <td className="p-2 text-right">{formatPaise(outward.gstr1TaxPaise)}</td>
            </tr>
            <tr>
              <td className="p-2 font-semibold">GSTR-3B Outward Liability</td>
              <td className="p-2 text-right">{formatPaise(outward.gstr3bTaxablePaise)}</td>
              <td className="p-2 text-right text-accent font-bold">{formatPaise(outward.gstr3bTaxPaise)}</td>
            </tr>
          </tbody>
        </table>

        <table className="w-full border border-line rounded text-left">
          <thead className="bg-app text-fg-muted border-b border-line">
            <tr>
              <th className="p-2">Input Tax Credit (ITC) Audit</th>
              <th className="p-2 text-right">Taxable / ITC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            <tr>
              <td className="p-2 font-semibold">Purchase Register Books ITC</td>
              <td className="p-2 text-right">{formatPaise(inward.booksItcPaise)}</td>
            </tr>
            <tr>
              <td className="p-2 font-semibold">GSTR-3B Net Eligible ITC</td>
              <td className="p-2 text-right text-success font-bold">{formatPaise(inward.gstr3bNetItcPaise)}</td>
            </tr>
            <tr>
              <td className="p-2 font-semibold">GSTR-2B Imported ITC ({formatPaise(inward.gstr2bMatchedItcPaise)} Matched)</td>
              <td className="p-2 text-right text-accent">{formatPaise(inward.gstr2bImportedItcPaise)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
