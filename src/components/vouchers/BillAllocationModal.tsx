import React, { useEffect, useState } from 'react';
import { VoucherBillRef } from '../../types';
import { formatPaise, paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { fetchPendingBills } from '../../services/voucherExtrasService';
import { Plus, Trash2, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { handleMasterFormKeyDown } from '../../utils/formEnterFlow';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

interface BillAllocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  ledgerId: string;
  ledgerName: string;
  entryType: 'Dr' | 'Cr';
  entryAmountPaise: number;
  voucherDate: string;
  defaultRefName: string;
  excludeVoucherId?: string;
  existingRefs: VoucherBillRef[];
  onSaveRefs: (refs: VoucherBillRef[]) => void;
}

export const BillAllocationModal: React.FC<BillAllocationModalProps> = ({
  isOpen,
  onClose,
  ledgerId,
  ledgerName,
  entryType,
  entryAmountPaise,
  voucherDate,
  defaultRefName,
  excludeVoucherId,
  existingRefs,
  onSaveRefs
}) => {
  const { tr } = useTranslation();
  const [pendingBills, setPendingBills] = useState<any[]>([]);
  const [rows, setRows] = useState<VoucherBillRef[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !ledgerId) return;
    setLoading(true);
    fetchPendingBills(ledgerId, voucherDate, excludeVoucherId)
      .then((bills) => setPendingBills(bills || []))
      .finally(() => setLoading(false));

    setRows(existingRefs.length > 0 ? existingRefs : [{ ledgerId, refType: 'NewRef', refName: defaultRefName || `BILL-${voucherDate}`, amountPaise: entryAmountPaise, type: entryType, dueDate: '' }]);
  }, [isOpen, ledgerId, voucherDate, excludeVoucherId]);

  if (!isOpen) return null;

  const totalAllocated = rows.reduce((s, r) => s + (r.amountPaise || 0), 0);
  const unallocated = entryAmountPaise - totalAllocated;

  const handleAutoFifo = () => {
    let remaining = entryAmountPaise;
    const allocated: VoucherBillRef[] = [];
    for (const bill of pendingBills) {
      if (remaining <= 0) break;
      const amt = Math.min(bill.pendingPaise, remaining);
      allocated.push({
        ledgerId,
        refType: 'AgstRef',
        refName: bill.refName,
        amountPaise: amt,
        type: entryType,
        dueDate: bill.dueDate || ''
      });
      remaining -= amt;
    }
    if (remaining > 0) {
      allocated.push({
        ledgerId,
        refType: pendingBills.length > 0 ? 'OnAccount' : 'NewRef',
        refName: pendingBills.length > 0 ? 'On Account' : defaultRefName || `BILL-${voucherDate}`,
        amountPaise: remaining,
        type: entryType,
        dueDate: ''
      });
    }
    setRows(allocated);
  };

  const addRow = () => {
    const firstPending = pendingBills[0];
    setRows([
      ...rows,
      { ledgerId, refType: firstPending ? 'AgstRef' : 'NewRef', refName: firstPending ? firstPending.refName : defaultRefName || `BILL-${voucherDate}`, amountPaise: Math.max(0, unallocated), type: entryType, dueDate: '' }
    ]);
  };

  const updateRow = (idx: number, patch: Partial<VoucherBillRef>) => {
    const next = [...rows];
    next[idx] = { ...next[idx], ...patch };
    setRows(next);
  };

  const handleApply = () => {
    onSaveRefs(rows.filter((r) => r.amountPaise > 0 && r.refName.trim()));
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      onConfirm={() => { if (totalAllocated <= entryAmountPaise) handleApply(); }}
      ariaLabel={`${tr('Bill-wise Details')} — ${ledgerName}`}
      maxWidthClass="max-w-3xl"
      panelClassName="border-2 border-accent text-xs"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <form
        onSubmit={(e) => { e.preventDefault(); if (totalAllocated <= entryAmountPaise) handleApply(); }}
        onKeyDown={handleMasterFormKeyDown}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 bg-app border-b border-line flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-fg font-mono uppercase">
              {tr('Bill-wise Details')} — {ledgerName}
            </h2>
            <p className="text-fg-muted font-mono">
              {tr('Target Amount')}: <span className="text-accent font-bold">{formatPaise(entryAmountPaise)}</span> ({entryType})
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1" aria-label="Close bill modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[68vh] overflow-y-auto">
          <div className="flex items-center justify-between bg-app p-2 rounded border border-line">
            <span className="font-mono text-fg-muted">
              {loading ? tr('Loading...') : `${pendingBills.length} ${tr('Pending')}`}
            </span>
            <div className="flex items-center gap-2">
              {pendingBills.length > 0 && (
                <button
                  type="button"
                  onClick={handleAutoFifo}
                  className="px-2.5 py-1 rounded bg-surface border border-accent text-accent font-bold font-mono flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{tr('Auto-Fill FIFO')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={addRow}
                className="px-2.5 py-1 rounded bg-surface border border-line text-fg font-mono flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr('Add Ref')}</span>
              </button>
            </div>
          </div>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-app text-fg-muted font-mono uppercase">
                <th className="py-2 px-2 w-32">{tr('Method')}</th>
                <th className="py-2 px-2">{tr('Bill Reference Name')}</th>
                <th className="py-2 px-2 w-32">{tr('Due Date')}</th>
                <th className="py-2 px-2 w-32 text-right">{tr('Amount (₹)')}</th>
                <th className="py-2 px-2 w-10 text-center">{tr('Del')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-2">
                    <select
                      aria-label="Bill ref method"
                      value={r.refType}
                      onChange={(e) => {
                        const refType = e.target.value as VoucherBillRef['refType'];
                        const firstBill = pendingBills[0];
                        updateRow(idx, {
                          refType,
                          refName:
                            refType === 'AgstRef' && firstBill
                              ? firstBill.refName
                              : refType === 'OnAccount'
                                ? 'On Account'
                                : r.refName
                        });
                      }}
                      className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
                    >
                      <option value="NewRef">{tr('New Ref')}</option>
                      <option value="AgstRef">{tr('Agst Ref')}</option>
                      <option value="Advance">{tr('Advance')}</option>
                      <option value="OnAccount">{tr('On Account')}</option>
                    </select>
                  </td>
                  <td className="py-2 px-2">
                    {r.refType === 'AgstRef' && pendingBills.length > 0 ? (
                      <select
                        aria-label="Select pending bill"
                        value={r.refName}
                        onChange={(e) => {
                          const picked = pendingBills.find((b) => b.refName === e.target.value);
                          updateRow(idx, {
                            refName: e.target.value,
                            amountPaise: picked ? Math.min(picked.pendingPaise, entryAmountPaise) : r.amountPaise,
                            dueDate: picked?.dueDate || ''
                          });
                        }}
                        className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
                      >
                        {pendingBills.map((b) => (
                          <option key={b.refName} value={b.refName}>
                            {b.refName} — Pending {formatPaise(b.pendingPaise)} ({b.date})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        aria-label="Bill ref name"
                        value={r.refName}
                        onChange={(e) => updateRow(idx, { refName: e.target.value })}
                        className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
                      />
                    )}
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="date"
                      value={r.dueDate || ''}
                      onChange={(e) => updateRow(idx, { dueDate: e.target.value })}
                      className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <NumericTextInput
                      maxDecimals={2}
                      aria-label="Bill allocation amount"
                      value={r.amountPaise ? paiseToRupees(r.amountPaise) : ''}
                      onChange={(e) => updateRow(idx, { amountPaise: rupeesToPaise(e.target.value) })}
                      className="w-full bg-app border border-line rounded px-2 py-1 text-right font-mono text-fg"
                    />
                  </td>
                  <td className="py-2 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                      className="text-danger p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 bg-app border-t border-line flex items-center justify-between font-mono">
          <div className="space-x-4">
            <span>
              {tr('Allocated')}: <strong className="text-fg">{formatPaise(totalAllocated)}</strong>
            </span>
            <span className={unallocated === 0 ? 'text-success' : 'text-warning'}>
              {tr('Remaining')}: <strong>{formatPaise(unallocated)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-surface border border-line text-fg-muted">
              {tr('Cancel')}
            </button>
            <button
              type="submit"
              disabled={totalAllocated > entryAmountPaise}
              className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {tr('Apply Bills')} (Ctrl+A)
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};
