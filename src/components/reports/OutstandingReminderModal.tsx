import React, { useMemo, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { buildPaymentReminderText, openPaymentReminderEmail, openPaymentReminderWhatsApp } from '../../utils/ledgerReminderHelper';
import { formatPaise } from '../../utils/formatters';
import type { Company } from '../../types';
import { Bell, Copy, Mail, MessageCircle, Printer, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

interface OutstandingControlsBarProps {
  isBillsOutstanding: boolean;
  billTypeFilter: 'all' | 'Dr' | 'Cr';
  setBillTypeFilter: (v: 'all' | 'Dr' | 'Cr') => void;
  overdueOnly: boolean;
  setOverdueOnly: (v: boolean) => void;
  reminderCount: number;
  onOpenReminder: () => void;
}

export const OutstandingControlsBar: React.FC<OutstandingControlsBarProps> = ({
  isBillsOutstanding,
  billTypeFilter,
  setBillTypeFilter,
  overdueOnly,
  setOverdueOnly,
  reminderCount,
  onOpenReminder
}) => (
  <div className="bg-surface border border-line rounded px-3 py-2 mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
    <div className="flex flex-wrap items-center gap-1.5 font-mono">
      {isBillsOutstanding &&
        ([
          ['all', 'All Bills'],
          ['Dr', 'Receivables (Dr)'],
          ['Cr', 'Payables (Cr)']
        ] as const).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setBillTypeFilter(val)}
            className={`px-2.5 py-1 rounded border ${
              billTypeFilter === val ? 'bg-accent text-accent-fg border-accent font-bold' : 'bg-app border-line text-fg-muted'
            }`}
          >
            {label}
          </button>
        ))}
      <button
        type="button"
        onClick={() => setOverdueOnly(!overdueOnly)}
        className={`px-2.5 py-1 rounded border ${
          overdueOnly ? 'bg-app border-danger text-danger font-bold' : 'bg-app border-line text-fg-muted'
        }`}
      >
        Overdue Only
      </button>
    </div>

    <button
      type="button"
      disabled={reminderCount === 0}
      onClick={onOpenReminder}
      className="px-3 py-1 bg-accent text-accent-fg font-bold rounded flex items-center gap-1.5 disabled:opacity-50"
    >
      <Bell className="w-3.5 h-3.5" />
      <span>Payment Reminder ({reminderCount})</span>
    </button>
  </div>
);

export interface OutstandingPartyCandidate {
  partyName: string;
  amountDuePaise: number;
  overdueDays?: number;
  refName?: string;
  phone?: string;
  email?: string;
}

export function filterAndSortUniversalRows(
  rows: Record<string, any>[],
  opts: {
    reportId: string;
    isOutstandingReport: boolean;
    billTypeFilter: 'all' | 'Dr' | 'Cr';
    overdueOnly: boolean;
    sortColumn?: string;
    sortDirection: 'asc' | 'desc';
    matchRow: (r: Record<string, any>) => boolean;
  }
): Record<string, any>[] {
  let out = rows.filter(opts.matchRow);
  if (opts.reportId === 'bills_outstanding' && opts.billTypeFilter !== 'all') {
    out = out.filter((r) => r.type === opts.billTypeFilter);
  }
  if (opts.isOutstandingReport && opts.overdueOnly) {
    out = out.filter((r) =>
      opts.reportId === 'bills_outstanding'
        ? (Number(r.overdueDays) || 0) > 0
        : (Number(r.days31To60Paise) || 0) + (Number(r.days61To90Paise) || 0) + (Number(r.days90PlusPaise) || 0) > 0
    );
  }
  if (opts.sortColumn) {
    const col = opts.sortColumn;
    out = [...out].sort((a, b) => {
      const valA = a[col];
      const valB = b[col];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      const cmp = typeof valA === 'number' && typeof valB === 'number' ? valA - valB : String(valA).localeCompare(String(valB));
      return opts.sortDirection === 'asc' ? cmp : -cmp;
    });
  }
  return out;
}

export function extractReminderCandidates(
  rows: Record<string, any>[],
  reportId: string,
  isOutstandingReport: boolean
): OutstandingPartyCandidate[] {
  if (!isOutstandingReport || reportId === 'payables_ageing') return [];
  return rows
    .filter((r) => (reportId === 'bills_outstanding' ? r.type === 'Dr' && r.pendingPaise > 0 : (r.totalOutstandingPaise || 0) > 0))
    .map((r) => ({
      partyName: r.partyName,
      amountDuePaise: reportId === 'bills_outstanding' ? r.pendingPaise : r.totalOutstandingPaise,
      overdueDays: r.overdueDays,
      refName: r.refName
    }));
}

interface OutstandingReminderModalProps {
  company?: Company | null;
  asOnDate: string;
  candidates: OutstandingPartyCandidate[];
  onClose: () => void;
}

export const OutstandingReminderModal: React.FC<OutstandingReminderModalProps> = ({
  company,
  asOnDate,
  candidates,
  onClose
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const selected = candidates[selectedIdx] || candidates[0];

  const reminderText = useMemo(() => {
    if (!selected) return '';
    const base = buildPaymentReminderText({
      company,
      partyName: selected.partyName,
      amountDuePaise: selected.amountDuePaise,
      asOnDate
    });
    if (selected.refName) {
      return `${base}\nPending Bill Ref: ${selected.refName}${selected.overdueDays ? ` (Overdue ${selected.overdueDays} days)` : ''}`;
    }
    return base;
  }, [company, selected, asOnDate]);

  const handleCopy = async () => {
    try {
      await copyText(reminderText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard optional in test jsdom */ }
  };

  if (!selected) return null;

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel="Receivable Payment Reminder Notice"
      maxWidthClass="max-w-lg"
      panelClassName="border-accent rounded-lg print:border-none print:shadow-none"
    >
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-accent uppercase font-mono">Receivable Payment Reminder Notice</h3>
            <p className="text-xs text-fg-muted">Select customer to copy, print, or share on WhatsApp</p>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg print:hidden"><X className="w-4 h-4" /></button>
        </div>

        <div className="text-xs space-y-2 print:hidden">
          <label className="block text-fg-muted font-semibold">Party / Customer</label>
          <select
            autoFocus
            aria-label="Select Customer for Reminder"
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
          >
            {candidates.map((c, i) => (
              <option key={`${c.partyName}_${c.refName || i}`} value={i}>
                {c.partyName} — {formatPaise(c.amountDuePaise)} {c.refName ? `(${c.refName})` : ''}
              </option>
            ))}
          </select>
        </div>

        <pre className="whitespace-pre-wrap bg-app border border-line rounded p-3 text-xs text-fg font-sans leading-relaxed">
          {reminderText}
        </pre>

        <div className="flex flex-wrap justify-end gap-2 print:hidden">
          <button type="button" onClick={() => void handleCopy()}
            className="px-3 py-1.5 bg-app border border-line hover:border-accent text-fg rounded text-xs font-semibold flex items-center gap-1.5">
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? 'Copied!' : 'Copy Notice'}</span>
          </button>
          <button type="button" onClick={() => openPaymentReminderWhatsApp(reminderText, selected.phone)}
            className="px-3 py-1.5 bg-app border border-success text-success rounded text-xs font-semibold flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button type="button" onClick={() => openPaymentReminderEmail({ email: selected.email, partyName: selected.partyName, companyName: company?.name, text: reminderText })}
            className="px-3 py-1.5 bg-app border border-accent text-accent rounded text-xs font-semibold flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            <span>Email</span>
          </button>
          <button type="button" onClick={() => window.print()}
            className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded text-xs flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            <span>Print Notice</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
