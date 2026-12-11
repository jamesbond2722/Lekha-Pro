import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldAlert, UserPlus } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { ReviewModel } from '../../../scan-engine/src/review/reviewModel';
import type { BillValidationSummary } from './billValidation';
import type { PurchaseVoucherDraft, ScanInvoice } from '../../../scan-engine/src/core/types';
import { ScanDraftAccountingTable } from './ScanDraftAccountingTable';
import { ScanLineItemsTable } from './ScanLineItemsTable';
import { LedgerPicker } from '../common/LedgerPicker';
import { useApp } from '../../context/AppContext';
import type { BBox } from '../../../scan-engine/src/core/types';
import {
  isoToDmyInput,
  type EditableHeaderField,
  type EditableTotalField
} from './scanReviewHelpers';

interface ScanResultPanelProps {
  notice: string | null;
  error: string | null;
  model: ReviewModel | null;
  validationSummary?: BillValidationSummary | null;
  invoice: ScanInvoice | null;
  draft: PurchaseVoucherDraft | null;
  rememberLayout: boolean;
  onToggleRememberLayout: (v: boolean) => void;
  onEditHeader: (field: EditableHeaderField, value: string) => void;
  onEditTotal: (field: EditableTotalField, value: string) => void;
  onEditLine: (lineNo: number, field: 'description' | 'hsn' | 'qty' | 'rate' | 'taxable' | 'gstRate', value: string) => void;
  onSplitLine?: (lineNo: number) => void;
  onMergeLineUp?: (lineNo: number) => void;
  onAddLine?: () => void;
  onRemoveLine?: (lineNo: number) => void;
  onSelectSupplierLedger?: (ledgerId: string, ledgerName: string) => void;
  onFocusBox?: (box: BBox | null) => void;
  onConfirmItem: (id: string) => void;
  onCreateSupplier: () => void;
  onOpenDraft: () => void;
}

const TOTAL_INPUTS: Array<{ key: EditableTotalField; label: string }> = [
  { key: 'taxableTotal', label: 'Taxable (Rs)' },
  { key: 'cgst', label: 'CGST (Rs)' },
  { key: 'sgst', label: 'SGST (Rs)' },
  { key: 'igst', label: 'IGST (Rs)' },
  { key: 'roundOff', label: 'Round Off' },
  { key: 'grandTotal', label: 'Grand Total' }
];

export const ScanResultPanel: React.FC<ScanResultPanelProps> = ({
  notice, error, model, validationSummary, invoice, draft, rememberLayout, onToggleRememberLayout,
  onEditHeader, onEditTotal, onEditLine, onSplitLine, onMergeLineUp, onAddLine, onRemoveLine,
  onSelectSupplierLedger, onFocusBox, onConfirmItem, onCreateSupplier, onOpenDraft
}) => {
  const appCtx = useApp();
  const ledgers = appCtx?.ledgers || [];
  const groups = appCtx?.groups || [];

  return (
  <div className="bg-surface border border-line rounded-lg p-3.5 flex flex-col gap-3">
    {notice && (
      <div className="p-2 rounded border border-line bg-success/10 text-success text-xs">{notice}</div>
    )}
    {error && (
      <div className="p-2.5 rounded border border-line bg-danger/10 text-danger text-xs flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{error}</span>
      </div>
    )}

    {!model && !error && (
      <div className="flex-1 flex items-center justify-center text-sm text-fg-muted py-12">
        Add a bill to begin. Nothing is posted until you review and confirm.
      </div>
    )}

    {model && invoice && draft && (
      <>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2.5 border-b border-line text-sm">
          <label className="flex flex-col gap-0.5">
            <span className="text-xs text-fg-muted flex items-center justify-between">
              <span>Supplier Name</span>
              {!draft.supplierLedgerId && (
                <button
                  type="button"
                  onClick={onCreateSupplier}
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Create new supplier
                </button>
              )}
            </span>
            {ledgers.length > 0 && onSelectSupplierLedger ? (
              <LedgerPicker
                ariaLabel="Supplier Ledger"
                voucherType="Purchase"
                field="party"
                ledgers={ledgers}
                groups={groups}
                value={draft.supplierLedgerId || ''}
                onChange={(id) => {
                  const found = ledgers.find((l) => l.id === id);
                  if (found) onSelectSupplierLedger(found.id, found.name);
                }}
                onAltC={onCreateSupplier}
                placeholder={invoice.supplier.name.value || 'Search or create supplier...'}
                recentScope="scan_supplier"
              />
            ) : (
              <input
                type="text"
                defaultValue={invoice.supplier.name.value || ''}
                onFocus={() => onFocusBox?.((invoice.supplier.name as any)?.bbox ?? null)}
                onBlur={(e) => onEditHeader('supplierName', e.target.value)}
                className="rounded border border-line bg-app px-2.5 py-1 font-medium"
              />
            )}
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-xs text-fg-muted">Supplier GSTIN</span>
            <input
              type="text"
              defaultValue={invoice.supplier.gstin.value || ''}
              onFocus={() => onFocusBox?.((invoice.supplier.gstin as any)?.bbox ?? null)}
              onBlur={(e) => onEditHeader('supplierGstin', e.target.value)}
              className="rounded border border-line bg-app px-2.5 py-1 font-mono"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-xs text-fg-muted">Invoice No.</span>
            <input
              type="text"
              defaultValue={invoice.invoiceNo.value || ''}
              onFocus={() => onFocusBox?.((invoice.invoiceNo as any)?.bbox ?? null)}
              onBlur={(e) => onEditHeader('invoiceNo', e.target.value)}
              className="rounded border border-line bg-app px-2.5 py-1"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5">
              <span className="text-xs text-fg-muted">Date (DD-MM-YYYY)</span>
              <input
                type="text"
                defaultValue={isoToDmyInput(invoice.invoiceDate.value)}
                onFocus={() => onFocusBox?.((invoice.invoiceDate as any)?.bbox ?? null)}
                onBlur={(e) => onEditHeader('invoiceDate', e.target.value)}
                className="rounded border border-line bg-app px-2.5 py-1"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-xs text-fg-muted">POS State</span>
              <input
                type="text"
                defaultValue={invoice.placeOfSupplyState.value || ''}
                onBlur={(e) => onEditHeader('placeOfSupply', e.target.value)}
                className="rounded border border-line bg-app px-2.5 py-1 font-mono"
              />
            </label>
          </div>
        </div>

        <ScanLineItemsTable
          invoice={invoice}
          draft={draft}
          onEditLine={onEditLine}
          onSplitLine={onSplitLine}
          onMergeLineUp={onMergeLineUp}
          onAddLine={onAddLine}
          onRemoveLine={onRemoveLine}
        />

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs">
          {TOTAL_INPUTS.map((tf) => {
            const val = invoice.totals[tf.key]?.value ?? 0;
            return (
              <label key={tf.key} className="flex flex-col gap-0.5">
                <span className="text-xs text-fg-muted">{tf.label}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  defaultValue={formatPaise(val, false)}
                  onFocus={() => onFocusBox?.((invoice.totals[tf.key] as any)?.bbox ?? null)}
                  onBlur={(e) => onEditTotal(tf.key, e.target.value)}
                  className="rounded border border-line bg-app px-2 py-1 text-right tabular-nums font-medium"
                />
              </label>
            );
          })}
        </div>

        <div className="space-y-1 max-h-36 overflow-y-auto">
          {model.items.map((it) => (
            <div key={it.id} className="flex items-center justify-between gap-2 p-2 rounded border border-line bg-app text-xs">
              <div className="flex items-start gap-1.5 min-w-0">
                {it.priority === 'block' ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-danger shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <span className="font-semibold">{it.label}: </span>
                  <span className="text-fg-muted">{it.issueText}</span>
                </div>
              </div>
              {it.priority !== 'info' && !it.confirmed && (
                <button
                  type="button"
                  onClick={() => onConfirmItem(it.id)}
                  className="px-2 py-0.5 rounded border border-line bg-surface hover:bg-accent hover:text-accent-fg text-xs shrink-0"
                >
                  Confirm
                </button>
              )}
              {it.confirmed && <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />}
            </div>
          ))}
        </div>

        {validationSummary && (
          <div className="p-2.5 rounded border border-line bg-app space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-fg">Bill Verification Status</span>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-1.5 py-0.5 rounded bg-success/10 text-success font-semibold">
                  {validationSummary.confirmedCount} confirmed
                </span>
                <span className="px-1.5 py-0.5 rounded bg-warning/10 text-warning font-semibold">
                  {validationSummary.checkCount} to check
                </span>
                <span className="px-1.5 py-0.5 rounded bg-danger/10 text-danger font-semibold">
                  {validationSummary.unreadableCount} unreadable
                </span>
              </div>
            </div>
            {validationSummary.fields
              .filter((f) => f.state !== 'confirmed')
              .map((f) => (
                <div
                  key={f.field}
                  className={`px-2 py-1 rounded text-xs ${
                    f.state === 'unreadable' ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'
                  }`}
                >
                  <strong>{f.label}:</strong> {f.reason}
                </div>
              ))}
          </div>
        )}

        <ScanDraftAccountingTable draft={draft} />

        <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-fg-muted cursor-pointer">
            <input
              type="checkbox"
              checked={rememberLayout}
              onChange={(e) => onToggleRememberLayout(e.target.checked)}
            />
            <span>Remember this supplier&apos;s layout</span>
          </label>
          <button
            type="button"
            onClick={onOpenDraft}
            className="lp-btn-primary text-xs px-4 py-1.5"
          >
            Create {draft.voucherType} Voucher
            {validationSummary && (validationSummary.checkCount > 0 || validationSummary.unreadableCount > 0)
              ? ` (${validationSummary.checkCount} to check, ${validationSummary.unreadableCount} unreadable)`
              : ''}
          </button>
        </div>
      </>
    )}
  </div>
  );
};
