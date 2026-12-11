import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  deleteRecurringVoucherTemplate,
  fetchRecurringVouchers,
  postRecurringVoucherNow,
  saveRecurringVoucherTemplate,
  type RecurringFrequency,
  type RecurringVoucherItem
} from '../../services/recurringVoucherService';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import type { VoucherDraft } from '../../context/useVoucherDraft';
import { buildVoucherPayload, NON_ACCOUNTING_STOCK_TYPES } from './voucherExtrasHelpers';
import { ModalShell } from '../common/ModalShell';

interface RecurringVouchersModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** When opened from an active voucher, allows saving that voucher as a recurring template. */
  currentDraft?: VoucherDraft;
}

export const RecurringVouchersModal: React.FC<RecurringVouchersModalProps> = ({
  isOpen,
  onClose,
  currentDraft
}) => {
  const { activeCompany, ledgers, groups, currentDate, refreshData } = useApp();
  const [items, setItems] = useState<RecurringVoucherItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [nextDate, setNextDate] = useState(currentDate);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadList = async () => {
    setLoading(true);
    try {
      const list = await fetchRecurringVouchers(false, currentDate);
      setItems(list);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load recurring templates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setNextDate(currentDate);
    if (currentDraft) {
      const party = ledgers.find((l) => l.id === currentDraft.partyLedgerId);
      setName(party ? `${currentDraft.activeType} - ${party.name}` : `Monthly ${currentDraft.activeType}`);
    }
    void loadList();
  }, [isOpen, currentDate]);

  if (!isOpen) return null;

  const canSaveDraft = Boolean(
    currentDraft &&
      (NON_ACCOUNTING_STOCK_TYPES.includes(currentDraft.activeType)
        ? currentDraft.stockEntries.some((s) => s.qty > 0)
        : currentDraft.entries.some((e) => e.amountPaise > 0))
  );

  const handleSaveCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDraft || !name.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const drSum = currentDraft.entries
      .filter((en) => en.type === 'Dr')
      .reduce((s, en) => s + (en.amountPaise || 0), 0);
    const payload = buildVoucherPayload({
      companyId: activeCompany?.id || '',
      voucherNumber: 'AUTO',
      activeType: currentDraft.activeType,
      voucherDate: currentDraft.voucherDate,
      referenceNo: currentDraft.referenceNo,
      isOptional: currentDraft.isOptional,
      isPostDated: currentDraft.isPostDated,
      instrumentType: currentDraft.instrumentType,
      partyLedgerId: currentDraft.partyLedgerId,
      isInterState: currentDraft.isInterState,
      isTaxInclusive: currentDraft.isTaxInclusive,
      isReverseCharge: currentDraft.isReverseCharge,
      narration: currentDraft.narration,
      entries: currentDraft.entries,
      stockEntries: currentDraft.stockEntries,
      billReferences: [],
      charges: currentDraft.charges,
      costCentres: currentDraft.costCentres,
      roundOffPaise: currentDraft.roundOffPaise,
      invoiceMode: currentDraft.invoiceMode,
      totalDrPaise: drSum,
      ledgers,
      groups: groups || []
    });

    const res = await saveRecurringVoucherTemplate({
      name: name.trim(),
      templateJson: JSON.stringify({
        ...payload,
        totalPaise: payload.totalAmountPaise,
        cgstPaise: payload.cgstTotalPaise,
        sgstPaise: payload.sgstTotalPaise,
        igstPaise: payload.igstTotalPaise
      }),
      frequency,
      nextDate
    });

    if (res) {
      setStatusMsg(`Saved recurring template "${name.trim()}".`);
      setName('');
      await loadList();
    } else {
      setErrorMsg('Could not save recurring template.');
    }
  };

  const handlePostNow = async (item: RecurringVoucherItem) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await postRecurringVoucherNow(item.id, currentDate);
    if (res.success) {
      setStatusMsg(`Posted ${res.voucherNumber} for "${item.name}". Next due: ${res.nextDate}.`);
      await Promise.all([loadList(), refreshData()]);
    } else {
      setErrorMsg(res.error || 'Could not post recurring voucher.');
    }
  };

  const handleDelete = async (id: string) => {
    await deleteRecurringVoucherTemplate(id);
    await loadList();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Recurring Vouchers"
      maxWidthClass="max-w-3xl"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-accent" />
            <div>
              <h2 className="text-sm font-bold uppercase font-mono">Recurring Vouchers &amp; Bills</h2>
              <p className="text-xs text-fg-muted">Save rent, retainers &amp; subscriptions once, and post on schedule</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-fg-muted hover:text-fg" title="Close (Esc)">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {statusMsg && (
            <div className="p-2.5 rounded border border-success bg-app text-success font-mono flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-2.5 rounded border border-danger bg-app text-danger font-mono">{errorMsg}</div>
          )}

          {canSaveDraft && (
            <form onSubmit={handleSaveCurrent} className="bg-app border border-line rounded-lg p-3 space-y-2">
              <div className="font-mono font-bold text-accent uppercase">Save Current Voucher as Recurring Template</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Template Name (e.g. Office Rent)"
                  className="sm:col-span-2 bg-surface border border-line rounded px-2.5 py-1.5 text-fg"
                />
                <select
                  aria-label="Recurring frequency"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                  className="bg-surface border border-line rounded px-2 py-1.5 text-fg"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="daily">Daily</option>
                </select>
                <input
                  type="date"
                  aria-label="Next due date"
                  value={nextDate}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="bg-surface border border-line rounded px-2 py-1.5 font-mono text-fg"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Recurring Template</span>
                </button>
              </div>
            </form>
          )}

          <div className="border border-line rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-app border-b border-line font-mono text-fg-muted uppercase">
                <tr>
                  <th className="p-2.5">Template Name</th>
                  <th className="p-2.5">Type &amp; Amount</th>
                  <th className="p-2.5">Frequency</th>
                  <th className="p-2.5">Next Due</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  <tr><td colSpan={5} className="p-5 text-center text-fg-muted">Loading...</td></tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-fg-muted">
                      No recurring templates yet. Open any Payment, Journal, or Sales voucher and click &quot;Recurring&quot; to save a template.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    let parsed: any = {};
                    try { parsed = JSON.parse(item.template_json || '{}'); } catch {}
                    const isDue = item.next_date <= currentDate;
                    return (
                      <tr key={item.id} className="hover:bg-app/50">
                        <td className="p-2.5 font-semibold text-fg">{item.name}</td>
                        <td className="p-2.5 font-mono">
                          <span className="text-accent font-bold">{parsed.voucherType || 'Voucher'}</span>
                          {' • '}
                          <span>{formatPaise(parsed.totalPaise || parsed.totalAmountPaise || 0)}</span>
                        </td>
                        <td className="p-2.5 capitalize font-mono">{item.frequency}</td>
                        <td className="p-2.5 font-mono">
                          <span className={isDue ? 'text-warning font-bold' : 'text-fg-muted'}>
                            {formatDateToDisplay(item.next_date)}
                            {isDue ? ' (Due)' : ''}
                          </span>
                        </td>
                        <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handlePostNow(item)}
                            className="px-2.5 py-1 rounded bg-app border border-accent text-accent font-mono font-bold inline-flex items-center gap-1 hover:bg-surface"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Post Now</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item.id)}
                            className="p-1 rounded text-danger hover:bg-app"
                            title="Delete template"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
