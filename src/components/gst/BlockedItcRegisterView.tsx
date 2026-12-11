import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileWarning } from 'lucide-react';
import { Toolbar } from '../ui/Toolbar';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StatusChip } from '../ui/StatusChip';
import { EmptyState } from '../ui/EmptyState';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';

export interface BlockedItcRegisterRow {
  id: string;
  date: string;
  voucherNumber: string;
  partyName: string;
  ledgerName: string;
  decision: 'expense_gst' | 'capitalise_gst' | 'pending_ca_review';
  reasonCode: string;
  taxablePaise: number;
  gstPaise: number;
}

export interface BlockedItcRegisterViewProps {
  rows: BlockedItcRegisterRow[];
  onOpenVoucher: (voucherNumber: string) => void;
}

/**
 * Phase 6A Blocked / Expensed ITC Register (G2.1 Item 10):
 * Lists all blocked/expensed GST lines and "Pending CA Review" items to
 * support GSTR-3B Table 4(D), GSTR-9, and the Ready-to-File checklist.
 */
export const BlockedItcRegisterView: React.FC<BlockedItcRegisterViewProps> = ({
  rows,
  onOpenVoucher,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'blocked' | 'ca_review'>('all');

  const filtered = useMemo(() => {
    if (filterMode === 'ca_review') return rows.filter((r) => r.decision === 'pending_ca_review');
    if (filterMode === 'blocked') return rows.filter((r) => r.decision !== 'pending_ca_review');
    return rows;
  }, [rows, filterMode]);

  const totalGstPaise = useMemo(
    () => filtered.reduce((s, r) => s + Math.round(r.gstPaise || 0), 0),
    [filtered],
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app text-fg">
      <Toolbar
        title="Blocked & Expensed ITC Register"
        subtitle="Audit trail of ineligible Section 17(5) GST added to cost and lines pending CA sign-off"
        rightSlot={
          <SegmentedControl
            ariaLabel="Filter ITC register"
            value={filterMode}
            onChange={setFilterMode}
            options={[
              { value: 'all', label: `All (${rows.length})` },
              { value: 'blocked', label: 'Expensed / Capitalised' },
              {
                value: 'ca_review',
                label: `Ask CA (${rows.filter((r) => r.decision === 'pending_ca_review').length})`,
              },
            ]}
          />
        }
      />

      <div className="p-4 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="No blocked or pending ITC lines in this period"
            description="Every purchase invoice in the selected period has eligible Input Tax Credit."
          />
        ) : (
          <div className="bg-surface border border-line rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs lp-num">
              <thead className="bg-surface-subtle border-b border-line text-2xs uppercase text-fg-secondary">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Vch No</th>
                  <th className="py-2 px-3">Supplier / Party</th>
                  <th className="py-2 px-3">Expense / Asset Ledger</th>
                  <th className="py-2 px-3">Reason</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Taxable</th>
                  <th className="py-2 px-3 text-right">GST Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onOpenVoucher(row.voucherNumber)}
                    className="hover:bg-row-hover cursor-pointer"
                  >
                    <td className="py-2 px-3 text-fg-secondary">{formatDateToDisplay(row.date)}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-accent">{row.voucherNumber}</td>
                    <td className="py-2 px-3 font-medium text-fg">{row.partyName}</td>
                    <td className="py-2 px-3 text-fg">{row.ledgerName}</td>
                    <td className="py-2 px-3 text-fg-muted font-mono">{row.reasonCode}</td>
                    <td className="py-2 px-3">
                      {row.decision === 'pending_ca_review' ? (
                        <StatusChip tone="pending">
                          <FileWarning className="w-3 h-3" />
                          <span>Pending CA Review</span>
                        </StatusChip>
                      ) : (
                        <StatusChip tone="blocked">
                          {row.decision === 'capitalise_gst' ? 'Capitalised' : 'Expensed (No ITC)'}
                        </StatusChip>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">{formatPaise(row.taxablePaise)}</td>
                    <td className="py-2 px-3 text-right font-semibold text-warning">{formatPaise(row.gstPaise)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-surface-subtle border-t-2 border-line font-bold">
                <tr>
                  <td colSpan={7} className="py-2 px-3 text-fg">
                    Total Blocked / Pending GST ({filtered.length} lines)
                  </td>
                  <td className="py-2 px-3 text-right text-warning">{formatPaise(totalGstPaise)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
