import React, { useEffect, useState } from 'react';
import { FileCheck2, Link2, PackageCheck, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { fetchPendingLinkableDocs } from '../../services/voucherExtrasService';
import { formatDateToDisplay, formatPaise, formatQty, generateId } from '../../utils/formatters';
import { calculateGst } from '../../services/accounting';
import type { StockEntry, VoucherType } from '../../types';

export interface LinkableDocRow {
  id: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  partyLedgerId: string | null;
  partyName: string;
  totalPaise: number;
  stockAlreadyPosted: boolean;
  items: Array<{
    itemId: string;
    itemName: string;
    hsnCode?: string;
    unitSymbol?: string;
    godownId?: string | null;
    ratePaise?: number;
    gstRatePercent?: number;
    pendingQtyMilli: number;
  }>;
}

interface LinkPendingNoteModalProps {
  isOpen: boolean;
  targetVoucherType: VoucherType;
  partyLedgerId?: string;
  isInterState: boolean;
  defaultGodownId: string;
  onClose: () => void;
  onSelectDocument: (doc: LinkableDocRow, mappedEntries: StockEntry[]) => void;
}

export const LinkPendingNoteModal: React.FC<LinkPendingNoteModalProps> = ({
  isOpen,
  targetVoucherType,
  partyLedgerId,
  isInterState,
  defaultGodownId,
  onClose,
  onSelectDocument
}) => {
  const [docs, setDocs] = useState<LinkableDocRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    setLoading(true);
    fetchPendingLinkableDocs(targetVoucherType, partyLedgerId || undefined)
      .then((rows) => {
        if (alive) setDocs(Array.isArray(rows) ? rows : []);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isOpen, targetVoucherType, partyLedgerId]);

  const handlePick = (doc: LinkableDocRow) => {
    const mapped: StockEntry[] = doc.items.map((it) => {
      const qtyMilli = Math.max(0, Math.round(it.pendingQtyMilli || 0));
      const ratePaise = Math.max(0, Math.round(it.ratePaise || 0));
      const amountPaise = Math.round((qtyMilli * ratePaise) / 1000);
      const gstRatePercent = it.gstRatePercent || 0;
      const tax = calculateGst(amountPaise, gstRatePercent, isInterState);
      return {
        id: generateId('se'),
        itemId: it.itemId,
        itemName: it.itemName,
        hsnCode: it.hsnCode || '9999',
        qty: qtyMilli / 1000,
        qtyMilli,
        unitSymbol: it.unitSymbol || 'Pcs',
        ratePaise,
        discountPercent: 0,
        discountPaise: 0,
        amountPaise,
        gstRatePercent,
        cgstPaise: tax.cgstPaise,
        sgstPaise: tax.sgstPaise,
        igstPaise: tax.igstPaise,
        totalPaise: tax.grandTotalPaise,
        godownId: it.godownId || defaultGodownId
      };
    });
    onSelectDocument(doc, mapped);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Link Pending Note or Order"
      maxWidthClass="max-w-2xl"
      panelClassName="rounded-xl"
      header={
        <div className="px-4 py-3 bg-surface-subtle border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-fg text-sm">
            <Link2 className="w-4 h-4 text-accent" />
            <span>
              Link Pending {targetVoucherType === 'Purchase' ? 'Receipt Note / Purchase Order' : 'Delivery Note / Sales Order'}
            </span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded text-fg-muted hover:text-fg">
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <div className="p-4 max-h-[70vh] overflow-y-auto space-y-2.5 text-xs">
        {loading ? (
          <div className="py-8 text-center text-fg-muted">Loading pending notes and orders...</div>
        ) : docs.length === 0 ? (
          <div className="py-8 text-center text-fg-muted">
            No pending {targetVoucherType === 'Purchase' ? 'Receipt Notes or Purchase Orders' : 'Delivery Notes, Sales Orders, or Quotes'} found.
          </div>
        ) : (
          docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => handlePick(doc)}
              className="w-full text-left p-3 rounded-lg border border-line bg-surface hover:border-accent hover:bg-accent-soft/40 transition space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-accent-soft text-accent font-mono font-bold">
                    {doc.voucherType} #{doc.voucherNumber}
                  </span>
                  <span className="font-semibold text-fg">{doc.partyName}</span>
                  <span className="text-fg-muted font-mono">{formatDateToDisplay(doc.date)}</span>
                </div>
                <span className="font-mono font-bold text-fg">{formatPaise(doc.totalPaise)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-fg-secondary">
                <span>
                  {doc.items.map((i) => `${i.itemName} (${formatQty(i.pendingQtyMilli)} ${i.unitSymbol || 'Pcs'})`).join(', ')}
                </span>
                {doc.stockAlreadyPosted ? (
                  <span className="inline-flex items-center gap-1 text-success font-semibold">
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Stock already recorded (no double count)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-accent font-semibold">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Order / Quote (will post stock on save)</span>
                  </span>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </ModalShell>
  );
};
