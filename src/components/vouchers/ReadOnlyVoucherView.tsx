import React, { useEffect, useState } from 'react';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import {
  defaultVoucherViewMode,
  loadVoucherViewMode,
  saveVoucherViewMode,
  type VoucherDisplayMode
} from '../../services/appSettingsService';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StatusChip } from '../ui/StatusChip';
import { VoucherViewItems, type ReadOnlyStockLine } from './VoucherViewItems';
import { VoucherViewLedger, type ReadOnlyVoucherLine } from './VoucherViewLedger';
import { VoucherViewTotals, type ReadOnlyChargeLine } from './VoucherViewTotals';

export type { ReadOnlyVoucherLine, ReadOnlyStockLine, ReadOnlyChargeLine };

export interface ReadOnlyVoucherData {
  voucherType: string;
  voucherNumber: string;
  voucherDate: string;
  referenceNo?: string;
  partyName?: string;
  partyGstin?: string;
  placeOfSupply?: string;
  narration?: string;
  isCancelled?: boolean;
  entries: ReadOnlyVoucherLine[];
  stockEntries?: ReadOnlyStockLine[];
  charges?: ReadOnlyChargeLine[];
  roundOffPaise?: number;
  billStatusLabel?: string;
  isSettled?: boolean;
  ewayBillNo?: string;
  ewayBillDate?: string;
  ewayValidUpto?: string;
}

export interface ReadOnlyVoucherViewProps {
  voucher: ReadOnlyVoucherData;
  /** Optional explicit override; if omitted, uses per-voucher-type default & SQLite preference. */
  defaultDetailed?: boolean;
  highlightedKeys?: ReadonlySet<string>;
  compact?: boolean;
  onOpenAuditTrail?: () => void;
}

/**
 * Phase P5 Single Read-Only Voucher Viewer:
 * - Default = Detailed for Sales, Purchase, Credit Note, Debit Note; Summary for Receipt/Payment/Journal/Contra.
 * - Remembers the user's last Summary/Detailed choice per voucher type in SQLite.
 * - Renders values strictly as clean text (zero input boxes), 15px base, colour-blind-safe Dr/Cr tokens.
 */
export const ReadOnlyVoucherView: React.FC<ReadOnlyVoucherViewProps> = ({
  voucher,
  defaultDetailed,
  highlightedKeys,
  compact = false,
  onOpenAuditTrail
}) => {
  const initialMode: VoucherDisplayMode =
    typeof defaultDetailed === 'boolean'
      ? defaultDetailed
        ? 'detailed'
        : 'summary'
      : defaultVoucherViewMode(voucher.voucherType);

  const [mode, setMode] = useState<VoucherDisplayMode>(initialMode);

  useEffect(() => {
    if (typeof defaultDetailed === 'boolean') {
      setMode(defaultDetailed ? 'detailed' : 'summary');
      return;
    }
    let active = true;
    setMode(defaultVoucherViewMode(voucher.voucherType));
    void loadVoucherViewMode(voucher.voucherType).then((saved) => {
      if (active) setMode(saved);
    });
    return () => {
      active = false;
    };
  }, [voucher.voucherType, defaultDetailed]);

  const handleModeChange = (next: string) => {
    const nextMode: VoucherDisplayMode = next === 'detailed' ? 'detailed' : 'summary';
    setMode(nextMode);
    void saveVoucherViewMode(voucher.voucherType, nextMode);
  };

  const isDetailed = mode === 'detailed';
  const totalDr = voucher.entries
    .filter((e) => e.type === 'Dr')
    .reduce((s, e) => s + Math.round(e.amountPaise || 0), 0);
  const totalCr = voucher.entries
    .filter((e) => e.type === 'Cr')
    .reduce((s, e) => s + Math.round(e.amountPaise || 0), 0);
  const primaryAmount = Math.max(totalDr, totalCr);

  const hasHighlight = (key: string) => Boolean(highlightedKeys?.has(key));

  return (
    <div className="bg-surface border border-line rounded-lg overflow-hidden text-xs">
      {/* Clean Single Header Strip (no repeated fields, no input boxes) */}
      <div className="px-4 py-2.5 bg-surface-subtle border-b border-line flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-accent-soft text-accent font-bold uppercase font-mono text-xs">
            {voucher.voucherType}
          </span>
          <span
            className={`font-mono font-bold text-sm text-fg ${
              hasHighlight('voucher_number') ? 'bg-[var(--warning-soft)] px-1 rounded' : ''
            }`}
          >
            #{voucher.voucherNumber || 'Draft'}
          </span>
          <span className="text-fg-muted">·</span>
          <span
            className={`lp-num text-xs text-fg-secondary font-medium ${
              hasHighlight('date') ? 'bg-[var(--warning-soft)] px-1 rounded font-semibold' : ''
            }`}
          >
            {formatDateToDisplay(voucher.voucherDate)}
          </span>
          {voucher.isCancelled && <StatusChip tone="cancelled">Cancelled</StatusChip>}
        </div>

        <div className="flex items-center gap-3">
          <span className="font-bold text-sm text-fg lp-num">{formatPaise(primaryAmount)}</span>
          <SegmentedControl
            ariaLabel="Voucher detail level"
            size="sm"
            value={mode}
            onChange={handleModeChange}
            options={[
              { value: 'summary', label: 'Summary' },
              { value: 'detailed', label: 'Detailed' }
            ]}
          />
        </div>
      </div>

      {/* Party, GSTIN, Place of Supply & Reference (pure read-only text) */}
      {(voucher.partyName || voucher.referenceNo || voucher.partyGstin || voucher.placeOfSupply) && (
        <div className="px-4 py-2 border-b border-line flex flex-wrap items-center justify-between gap-3 bg-surface text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {voucher.partyName && (
              <div className={hasHighlight('party_ledger_id') ? 'bg-[var(--warning-soft)] px-1.5 py-0.5 rounded' : ''}>
                <span className="text-fg-muted mr-1.5">Party:</span>
                <span className="font-semibold text-xs text-fg">{voucher.partyName}</span>
              </div>
            )}
            {voucher.partyGstin && (
              <div>
                <span className="text-fg-muted mr-1">GSTIN:</span>
                <span className="font-mono font-medium text-fg">{voucher.partyGstin}</span>
              </div>
            )}
            {voucher.placeOfSupply && (
              <div>
                <span className="text-fg-muted mr-1">Place of Supply:</span>
                <span className="font-medium text-fg">{voucher.placeOfSupply}</span>
              </div>
            )}
            {voucher.ewayBillNo && (
              <div data-testid="voucher-view-eway">
                <span className="text-fg-muted mr-1">E-Way Bill:</span>
                <span className="font-mono font-semibold text-fg">{voucher.ewayBillNo}</span>
                {voucher.ewayValidUpto && (
                  <span className="text-fg-secondary ml-1.5 font-mono">
                    (Valid Upto: {voucher.ewayValidUpto.slice(0, 16).replace('T', ' ')} IST)
                  </span>
                )}
              </div>
            )}
          </div>
          {voucher.referenceNo && (
            <div className="text-fg-secondary font-mono">
              Ref: <span className="text-fg font-semibold">{voucher.referenceNo}</span>
            </div>
          )}
        </div>
      )}

      {/* Detailed mode: Item table + GST summary by rate first */}
      {isDetailed && voucher.stockEntries && voucher.stockEntries.length > 0 && (
        <VoucherViewItems stockEntries={voucher.stockEntries} compact={compact} />
      )}

      {/* Accounting Dr/Cr Lines */}
      <VoucherViewLedger
        entries={voucher.entries}
        totalDrPaise={totalDr}
        totalCrPaise={totalCr}
        hasHighlight={hasHighlight}
      />

      {/* Charges, Round-off, Grand Total, Amount in Words, Narration, Bill Status & Audit Trail */}
      <VoucherViewTotals
        grandTotalPaise={primaryAmount}
        charges={isDetailed ? voucher.charges : undefined}
        roundOffPaise={isDetailed ? voucher.roundOffPaise : 0}
        narration={voucher.narration}
        billStatusLabel={voucher.billStatusLabel}
        isSettled={voucher.isSettled}
        narrationHighlighted={hasHighlight('narration')}
        onOpenAuditTrail={onOpenAuditTrail}
      />
    </div>
  );
};
