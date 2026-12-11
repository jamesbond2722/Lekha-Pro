import React, { useState } from 'react';
import { copyText } from '../../../utils/copyText';
import { Copy, FilePlus2, CheckCircle2, Ban } from 'lucide-react';
import type { MatchedRow } from '../../../../electron/engine/gst/gstr2bMatcherEngine';
import { formatPaise } from '../../../utils/formatters';
import { formatDisplayDate } from '../../../shared/periodLabels';
import { ModalShell } from '../../common/ModalShell';

interface Gstr2bExceptionsInboxProps {
  rows: MatchedRow[];
  onCreatePurchaseDraft: (row: MatchedRow) => void;
  onAcceptRow: (row: MatchedRow) => void;
  onHoldItc: (row: MatchedRow) => void;
  onIgnoreRow: (row: MatchedRow) => void;
}

export function buildSupplierFollowUpMessage(rows: MatchedRow[]): string {
  const lines = rows.map(
    (r, i) =>
      `${i + 1}. Invoice ${r.normalizedInvoiceNo} dated ${formatDisplayDate(r.invoiceDate)} - Taxable ${formatPaise(r.books?.taxablePaise || 0)}`
  );
  return [
    'Dear Supplier,',
    'The following purchase invoice(s) recorded in our books have not yet appeared in our GSTR-2B:',
    ...lines,
    'Kindly upload them in your upcoming GSTR-1 so we can claim ITC smoothly. Thank you.',
  ].join('\n');
}

export const Gstr2bExceptionsInbox: React.FC<Gstr2bExceptionsInboxProps> = ({
  rows,
  onCreatePurchaseDraft,
  onAcceptRow,
  onHoldItc,
  onIgnoreRow,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [supplierMsgModal, setSupplierMsgModal] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const exceptions = rows.filter((r) => r.matchBucket !== 'matched');
  const resolvedCount = exceptions.filter((r) => Boolean(r.actionTaken)).length;
  const activeRow = exceptions[Math.min(selectedIdx, Math.max(0, exceptions.length - 1))];

  if (exceptions.length === 0) return null;

  return (
    <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div>
          <div className="font-bold text-fg">
            Exceptions Inbox ({resolvedCount} of {exceptions.length} resolved)
          </div>
          <div className="text-[11px] text-fg-muted">
            Resolve mismatches, create missing purchase drafts from 2B, or copy a follow-up message for suppliers.
          </div>
        </div>
        {rows.some((r) => r.matchBucket === 'in_books_only') && (
          <button
            type="button"
            onClick={() => {
              setCopied(false);
              setSupplierMsgModal(buildSupplierFollowUpMessage(rows.filter((r) => r.matchBucket === 'in_books_only')));
            }}
            className="px-2.5 py-1 rounded border border-line bg-app hover:border-accent text-fg inline-flex items-center gap-1"
          >
            <Copy className="w-3.5 h-3.5 text-accent" />
            <span>Copy Supplier Follow-up Message</span>
          </button>
        )}
      </div>

      {activeRow && (
        <div className="p-2.5 rounded border border-line bg-app flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="font-semibold text-fg">
              {activeRow.twoB?.supplierName || activeRow.supplierGstin} - Invoice #{activeRow.normalizedInvoiceNo} (
              {formatDisplayDate(activeRow.invoiceDate)})
            </div>
            <div className="text-fg-muted">
              Status: <strong className="uppercase">{activeRow.matchBucket.replace(/_/g, ' ')}</strong> | 2B Taxable:{' '}
              <strong>{activeRow.twoB ? formatPaise(activeRow.twoB.taxableValuePaise) : '-'}</strong> | Books Taxable:{' '}
              <strong>{activeRow.books ? formatPaise(activeRow.books.taxablePaise) : '-'}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeRow.matchBucket === 'in_2b_only' && (
              <>
                <button
                  type="button"
                  onClick={() => onCreatePurchaseDraft(activeRow)}
                  className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> Create Purchase Draft from 2B
                </button>
                <button
                  type="button"
                  onClick={() => onIgnoreRow(activeRow)}
                  className="px-2.5 py-1 rounded border border-line bg-surface text-fg-muted inline-flex items-center gap-1"
                >
                  <Ban className="w-3.5 h-3.5" /> Ignore (Not Ours)
                </button>
              </>
            )}
            {activeRow.matchBucket === 'in_books_only' && (
              <button
                type="button"
                onClick={() => onHoldItc(activeRow)}
                className="px-2.5 py-1 rounded bg-warning/15 text-warning font-semibold"
              >
                Hold ITC until Supplier Files
              </button>
            )}
            {(activeRow.matchBucket === 'mismatch' || activeRow.matchBucket === 'probable') && (
              <button
                type="button"
                onClick={() => onAcceptRow(activeRow)}
                className="px-2.5 py-1 rounded bg-success/15 text-success font-semibold inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Accept Match
              </button>
            )}
            {exceptions.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedIdx((i) => (i + 1) % exceptions.length)}
                className="px-2 py-1 rounded border border-line bg-surface text-fg"
              >
                Next ({selectedIdx + 1}/{exceptions.length})
              </button>
            )}
          </div>
        </div>
      )}

      {supplierMsgModal !== null && (
        <ModalShell isOpen={true} onDismiss={() => setSupplierMsgModal(null)} ariaLabel="Message to Supplier" maxWidthClass="max-w-lg">
          <div className="p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-fg">Ready Message for Supplier (WhatsApp / Email)</h3>
            <textarea
              rows={7}
              value={supplierMsgModal}
              onChange={(e) => setSupplierMsgModal(e.target.value)}
              className="w-full rounded border border-line bg-app p-2 font-sans"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSupplierMsgModal(null)} className="px-3 py-1 rounded border border-line bg-surface">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  void copyText(supplierMsgModal);
                  setCopied(true);
                }}
                className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold"
              >
                {copied ? 'Copied!' : 'Copy Text'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
