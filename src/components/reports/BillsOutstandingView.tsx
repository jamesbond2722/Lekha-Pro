import React, { useEffect, useMemo, useRef, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { openLedger } from '../../utils/openLedger';
import { Bell, CheckCircle2, FileSpreadsheet, MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { fetchBillsOutstandingReport } from '../../services/voucherExtrasService';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { triggerReportPrint } from '../../utils/printHelper';
import { buildPaymentReminderText, findPartyContact, openPaymentReminderWhatsApp } from '../../utils/ledgerReminderHelper';
import { buildBillSettlementVoucher } from './billsOutstandingSettlement';
import { KeyboardList } from '../common/KeyboardList';
import { HUB_FOCUS_LIST_EVENT } from '../hub/hubTypes';
import { ReportHeadingBar } from './ReportHeadingBar';
import { OutstandingReminderModal, type OutstandingPartyCandidate } from './OutstandingReminderModal';
import { useTranslation } from '../../i18n/LanguageContext';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { RowContextMenu } from '../ui/RowContextMenu';
import { pushToast } from '../../services/notificationStore';
import type { MarkColorSlot } from '../ui/DataTable';

export interface NativeOutstandingBillRow {
  id: string;
  partyId: string;
  partyName: string;
  groupName?: string;
  refName: string;
  refType?: string;
  date: string;
  dueDate?: string;
  type: 'Dr' | 'Cr';
  originalPaise: number;
  clearedPaise: number;
  pendingPaise: number;
  overdueDays: number;
}

type OutstandingTab = 'all' | 'receivable' | 'payable' | 'overdue';

const MARK_ROW_CLASSES: Record<MarkColorSlot, string> = {
  1: 'border-l-[3px] border-l-mark-1 bg-mark-1-soft font-semibold',
  2: 'border-l-[3px] border-l-mark-2 bg-mark-2-soft font-semibold',
  3: 'border-l-[3px] border-l-mark-3 bg-mark-3-soft font-semibold',
  4: 'border-l-[3px] border-l-mark-4 bg-mark-4-soft font-semibold',
};

interface BillsOutstandingViewProps {
  /** Opens on receivables or payables (used by the Sales and Purchase hubs). */
  initialTab?: 'receivable' | 'payable';
  /** Inside a hub: Back and Esc return to the hub list instead of closing the tab. */
  embedded?: boolean;
}

export const BillsOutstandingView: React.FC<BillsOutstandingViewProps> = ({ initialTab, embedded = false }) => {
  const { activeCompany, activeTab, currentDate, periodTo, ledgers = [], openTab, openVoucherModal, closeActiveTab: closeTabNow, setIsPeriodModalOpen } = useApp();
  const closeActiveTab = embedded ? () => window.dispatchEvent(new Event(HUB_FOCUS_LIST_EVENT)) : closeTabNow;
  const { config, openF12 } = useReportConfig();
  const billsCfg = config.billsOutstanding;
  const { t, tr, tm } = useTranslation();

  const asOnDate = periodTo || currentDate;
  const [rows, setRows] = useState<NativeOutstandingBillRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<OutstandingTab>(initialTab ?? 'all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ pos: { x: number; y: number }; row: NativeOutstandingBillRow; idx: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  useTabScrollMemory(scrollRef, activeTab?.id, !loading);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchBillsOutstandingReport({ type: 'all', asOnDate })
      .then((res) => { if (active) setRows(res); })
      .catch((err: any) => { if (active) setError(err?.message || 'Could not load Bills Outstanding from the database.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [asOnDate]);

  const totals = useMemo(() => {
    let drPaise = 0;
    let crPaise = 0;
    let overdueCount = 0;
    for (const r of rows) {
      if (r.type === 'Dr') drPaise += r.pendingPaise;
      else crPaise += r.pendingPaise;
      if ((r.overdueDays || 0) > 0) overdueCount += 1;
    }
    return { drPaise, crPaise, overdueCount };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (!billsCfg.showCleared && r.pendingPaise === 0) return false;
        if (billsCfg.showOverdueOnly && (r.overdueDays || 0) <= 0) return false;
        if (tab === 'receivable' && r.type !== 'Dr') return false;
        if (tab === 'payable' && r.type !== 'Cr') return false;
        if (tab === 'overdue' && (r.overdueDays || 0) <= 0) return false;
        if (q) {
          const hay = `${r.partyName} ${tm(r.partyName)} ${r.refName} ${r.groupName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (billsCfg.sortBy === 'amount_desc') return b.pendingPaise - a.pendingPaise;
        if (billsCfg.sortBy === 'party_asc') return a.partyName.localeCompare(b.partyName);
        return (b.overdueDays || 0) - (a.overdueDays || 0) || b.pendingPaise - a.pendingPaise;
      });
  }, [rows, tab, searchTerm, tm, billsCfg]);

  const marking = useRowMarking(
    filtered,
    {
      getKey: (r) => r.id,
      getDebitPaise: (r) => (r.type === 'Dr' ? r.pendingPaise : 0),
      getCreditPaise: (r) => (r.type === 'Cr' ? r.pendingPaise : 0),
    },
    setSelectedIdx,
  );

  const reminderCandidates = useMemo<OutstandingPartyCandidate[]>(
    () =>
      filtered
        .filter((r) => r.type === 'Dr' && r.pendingPaise > 0)
        .map((r) => {
          const contact = findPartyContact(ledgers, r.partyId, r.partyName);
          return { partyName: r.partyName, amountDuePaise: r.pendingPaise, overdueDays: r.overdueDays, refName: r.refName, ...contact };
        }),
    [filtered, ledgers],
  );

  const handleQuickRowRemind = async (row: NativeOutstandingBillRow, e: React.MouseEvent) => {
    e.stopPropagation();
    const base = buildPaymentReminderText({ company: activeCompany, partyName: row.partyName, amountDuePaise: row.pendingPaise, asOnDate });
    const fullMsg = `${base}
Pending Bill Ref: ${row.refName}${row.overdueDays ? ` (Overdue ${row.overdueDays} days)` : ''}`;
    try { await copyText(fullMsg); } catch { /* ignore */ }
    const { phone } = findPartyContact(ledgers, row.partyId, row.partyName);
    openPaymentReminderWhatsApp(fullMsg, phone);
    pushToast({ tone: 'success', title: 'Payment reminder opened', detail: `${row.partyName} (${row.refName})` });
  };

  const handleExportCsv = (onlyMarked = false) => {
    const source = onlyMarked ? filtered.filter((r) => marking.markedMap.has(r.id)) : filtered;
    const headers = ['Party Name', 'Bill Ref', 'Bill Date', 'Due Date', 'Overdue (Days)', 'Type', 'Bill Amount (Rs)', 'Cleared (Rs)', 'Pending (Rs)'];
    const csvRows = source.map((r) => [
      r.partyName, r.refName, r.date, r.dueDate || '', r.overdueDays || 0,
      r.type === 'Dr' ? 'Receivable (Dr)' : 'Payable (Cr)',
      (r.originalPaise / 100).toFixed(2), (r.clearedPaise / 100).toFixed(2), (r.pendingPaise / 100).toFixed(2),
    ]);
    exportToCsv(`BillsOutstanding_${activeCompany?.name || 'Company'}_${asOnDate}${onlyMarked ? '_Marked' : ''}.csv`, headers, csvRows);
  };

  const filteredTotalPaise = useMemo(() => filtered.reduce((sum, r) => sum + r.pendingPaise, 0), [filtered]);

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-2.5 bg-app text-fg print:overflow-visible">
      <ReportHeadingBar
        title={t('navBillsOutstanding')}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<FileSpreadsheet className="w-5 h-5 text-accent" />}
        toDate={asOnDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search party or bill #... (Ctrl+F)"
        onExportCsv={() => handleExportCsv(false)}
        onPrint={triggerReportPrint}
        filterSummary={buildReportFilterSummary({ extra: [tab !== 'all' ? `Tab: ${tab}` : '', searchTerm.trim() ? `Search: "${searchTerm.trim()}"` : ''] })}
        onOpenF12={() => openF12('billsOutstanding')}
        extraControls={[
          { label: 'All Bills', active: tab === 'all', onClick: () => setTab('all') },
          { label: 'Receivables from Parties', active: tab === 'receivable', onClick: () => setTab('receivable') },
          { label: 'Payables to Suppliers', active: tab === 'payable', onClick: () => setTab('payable') },
          { label: `Overdue Only (${totals.overdueCount})`, active: tab === 'overdue', onClick: () => setTab('overdue') },
        ]}
        statusBanner={
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-mono">
              <span className="text-success font-semibold">{tr('To Receive (Dr):')} {formatPaise(totals.drPaise)}</span>
              <span className="text-warning font-semibold">{tr('To Pay (Cr):')} {formatPaise(totals.crPaise)}</span>
              <span className="text-fg-muted">• {filtered.length} {tr('bills')} ({formatPaise(filteredTotalPaise)})</span>
            </div>
            <button
              type="button"
              disabled={reminderCandidates.length === 0}
              onClick={() => setShowReminderModal(true)}
              className="px-3 py-1 rounded-md bg-accent text-accent-fg font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 hover:opacity-95 transition"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{tr('Payment Reminder')} ({reminderCandidates.length})</span>
            </button>
          </div>
        }
      />

      {error && <div role="alert" className="p-2.5 rounded-lg border border-danger bg-surface text-danger text-xs font-semibold">{error}</div>}

      <div className="flex-1 min-h-0 flex flex-col bg-surface border border-line rounded-lg overflow-hidden print:overflow-visible">
        <div className="flex-1 min-h-0 overflow-auto scroll-pt-10 scroll-pb-10 print:overflow-visible">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-surface-subtle">
              <tr className="border-b border-line font-mono text-fg-secondary uppercase">
                <th className="py-2 px-3">{tr('Party Name')}</th>
                <th className="py-2 px-2">{tr('Bill Ref')}</th>
                <th className="py-2 px-2">{tr('Bill Date')}</th>
                <th className="py-2 px-2">{tr('Due Date')}</th>
                <th className="py-2 px-2 text-right">{tr('Overdue')}</th>
                <th className="py-2 px-2 text-center">{tr('Dr/Cr')}</th>
                <th className="py-2 px-3 text-right">{tr('Pending Balance')}</th>
                <th className="py-2 px-2 text-center print:hidden">{tr('Action')}</th>
              </tr>
            </thead>
            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={filtered}
              selectedIndex={selectedIdx}
              onSelectIndex={setSelectedIdx}
              getKey={(r) => r.id}
              getText={(r) => `${r.partyName} ${r.refName}`}
              onEnter={(r) => openLedger(r.partyId, { openTab, ledgerName: r.partyName, trail: ['Bills Outstanding'] })}
              onSpace={(_r, idx) => marking.toggleSpaceAt(idx)}
              onShiftSpace={(_r, idx) => marking.markRangeTo(idx)}
              onCtrlSpace={() => marking.toggleAllVisible()}
              onEsc={() => {
                if (!marking.handleEscWithMarks()) closeActiveTab();
              }}
              emptyMessage={loading ? tr('Loading pending bills...') : tr('No pending bills found as on this date.')}
              renderItem={(r, idx, isSelected) => {
                const markSlot = marking.markedMap.get(r.id);
                const rowClass = markSlot
                  ? MARK_ROW_CLASSES[markSlot]
                  : isSelected
                    ? 'bg-row-selected border-l-[3px] border-l-accent font-semibold'
                    : 'hover:bg-row-hover border-l-[3px] border-l-transparent';
                return (
                  <tr
                    key={r.id}
                    onClick={() => openLedger(r.partyId, { openTab, ledgerName: r.partyName, trail: ['Bills Outstanding'] })}
                    onContextMenu={(e) => { e.preventDefault(); setSelectedIdx(idx); setCtxMenu({ pos: { x: e.clientX, y: e.clientY }, row: r, idx }); }}
                    className={`cursor-pointer transition ${rowClass}`}
                  >
                    <td className="py-1.5 px-3 font-medium text-fg">{tm(r.partyName)}</td>
                    <td className="py-1.5 px-2 font-mono text-accent font-semibold">{r.refName}</td>
                    <td className="py-1.5 px-2 font-mono text-fg-muted">{formatDateToDisplay(r.date)}</td>
                    <td className="py-1.5 px-2 font-mono text-fg-muted">{r.dueDate ? formatDateToDisplay(r.dueDate) : '—'}</td>
                    <td className={`py-1.5 px-2 text-right font-mono ${r.overdueDays > 0 ? 'text-danger font-bold' : 'text-fg-muted'}`}>{r.overdueDays > 0 ? `${r.overdueDays}d` : 'Current'}</td>
                    <td className="py-1.5 px-2 text-center">
                      <span className={`px-2 py-0.5 rounded font-mono font-bold text-2xs ${r.type === 'Dr' ? 'bg-app text-success border border-success/40' : 'bg-app text-warning border border-warning/40'}`}>{r.type}</span>
                    </td>
                    <td className="py-1.5 px-3 text-right lp-num font-bold text-fg">{formatPaise(r.pendingPaise)}</td>
                    <td className="py-1.5 px-2 text-center print:hidden">
                      <div className="inline-flex items-center gap-1">
                        {r.pendingPaise > 0 && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); const { voucherType, preset } = buildBillSettlementVoucher(r, ledgers); openVoucherModal?.(voucherType, undefined, preset); }} title={`Settle ${r.refName}`} className="px-1.5 py-0.5 rounded border border-accent/50 bg-accent-soft text-accent hover:bg-accent hover:text-accent-fg transition inline-flex items-center gap-1 text-2xs font-semibold">
                            <CheckCircle2 className="w-3 h-3" /><span>{tr(r.type === 'Dr' ? 'Receipt' : 'Pay')}</span>
                          </button>
                        )}
                        {r.type === 'Dr' && r.pendingPaise > 0 && (
                          <button type="button" onClick={(e) => void handleQuickRowRemind(r, e)} title={`Send payment reminder for ${r.partyName}`} className="p-1 rounded border border-success/40 bg-app text-success hover:bg-surface transition inline-flex items-center gap-1">
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }}
            />
            <tfoot className="sticky bottom-0 z-10 bg-surface-subtle border-t-2 border-line font-mono text-xs font-bold">
              <tr>
                <td colSpan={6} className="py-2 px-3 text-fg">{tr('Total')} ({filtered.length})</td>
                <td className="py-2 px-3 text-right text-accent lp-num">{formatPaise(filteredTotalPaise)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <SelectionTray
          summary={marking.summary}
          activeSlot={marking.activeSlot}
          onChangeSlot={marking.setActiveSlot}
          onExportMarked={() => handleExportCsv(true)}
          onPrintMarked={triggerReportPrint}
          onCopySummary={() => {
            const text = `Marked ${marking.summary.count} bills | Dr: ${formatPaise(marking.summary.debitPaise)} | Cr: ${formatPaise(marking.summary.creditPaise)} | Net: ${formatPaise(marking.summary.netDiffPaise)} ${marking.summary.netSide}`;
            void copyText(text);
            pushToast({ tone: 'info', title: 'Marked bills copied', detail: text });
          }}
          onClear={marking.clearMarks}
        />
      </div>

      <RowContextMenu
        position={ctxMenu?.pos || null}
        onClose={() => setCtxMenu(null)}
        actions={ctxMenu ? [
          { id: 'ledger', label: 'Open Party Ledger', shortcut: 'Enter', onSelect: () => openLedger(ctxMenu.row.partyId, { openTab, ledgerName: ctxMenu.row.partyName, trail: ['Bills Outstanding'] }) },
          { id: 'settle', label: ctxMenu.row.type === 'Dr' ? 'Record Receipt' : 'Record Payment', onSelect: () => { const { voucherType, preset } = buildBillSettlementVoucher(ctxMenu.row, ledgers); openVoucherModal?.(voucherType, undefined, preset); } },
          { id: 'mark', label: 'Mark / Unmark Bill', shortcut: 'Space', onSelect: () => marking.toggleSpaceAt(ctxMenu.idx) },
        ] : []}
      />
      {showReminderModal && <OutstandingReminderModal company={activeCompany} asOnDate={asOnDate} candidates={reminderCandidates} onClose={() => setShowReminderModal(false)} />}
    </div>
  );
};
