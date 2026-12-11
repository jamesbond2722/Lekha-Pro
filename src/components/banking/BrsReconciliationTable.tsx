import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Check, Calendar, FileText, RotateCcw } from 'lucide-react';

export interface BrsRow {
  entryId: string;
  voucherId: string;
  voucherNo: string;
  voucherType: string;
  date: string;
  partyName: string;
  debitPaise: number;
  creditPaise: number;
  bankClearingDate?: string | null;
  chequeNo?: string | null;
}

interface BrsReconciliationTableProps {
  rows: BrsRow[];
  onReconcile: (entryId: string, bankDate: string) => Promise<void>;
  onUnreconcile?: (entryId: string) => Promise<void>;
  onOpenAdvice?: (voucherId: string) => void;
  loading?: boolean;
}

export const BrsReconciliationTable: React.FC<BrsReconciliationTableProps> = ({
  rows,
  onReconcile,
  onUnreconcile,
  onOpenAdvice,
  loading
}) => {
  const [clearingDates, setClearingDates] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const handleDateChange = (id: string, date: string) => {
    setClearingDates((prev) => ({ ...prev, [id]: date }));
  };

  const handleSave = async (row: BrsRow) => {
    const chosenDate = clearingDates[row.entryId] || new Date().toISOString().split('T')[0];
    setSavingId(row.entryId);
    try {
      await onReconcile(row.entryId, chosenDate);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="bg-surface border border-line rounded overflow-hidden shadow">
      <div className="bg-surface px-4 py-2.5 border-b border-line flex justify-between items-center">
        <h3 className="text-xs font-bold text-accent uppercase tracking-wider font-mono">
          Bank Statement Reconciliation Entries ({rows.length})
        </h3>
        <span className="text-xs text-fg-muted">
          Set Bank Clearing Date & Reconcile
        </span>
      </div>

      <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono sticky top-0 border-b border-line z-10">
            <tr>
              <th className="p-2.5 border-r border-line w-24">Date</th>
              <th className="p-2.5 border-r border-line w-32">Voucher No</th>
              <th className="p-2.5 border-r border-line">Particulars</th>
              <th className="p-2.5 border-r border-line text-right w-28">Debit (Deposit)</th>
              <th className="p-2.5 border-r border-line text-right w-28">Credit (Withdrawal)</th>
              <th className="p-2.5 border-r border-line w-36">Bank Date</th>
              <th className="p-2.5 text-center w-28">Status / Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-fg-muted">
                  {loading ? 'Loading bank transactions...' : 'No bank voucher entries found for this ledger.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isCleared = !!row.bankClearingDate;
                const currentDate = clearingDates[row.entryId] || row.bankClearingDate || '';

                return (
                  <tr key={row.entryId} className="hover:bg-surface transition">
                    <td className="p-2.5 border-r border-line font-mono">{row.date}</td>
                    <td className="p-2.5 border-r border-line font-mono text-accent font-bold">{row.voucherNo}</td>
                    <td className="p-2.5 border-r border-line">
                      <div className="font-semibold text-fg">{row.partyName}</div>
                      <div className="text-[11px] text-fg-muted">
                        {row.voucherType}
                        {row.chequeNo ? ` • Chq #${row.chequeNo}` : ''}
                      </div>
                    </td>
                    <td className="p-2.5 border-r border-line text-right font-num font-bold text-success">
                      {row.debitPaise > 0 ? formatPaise(row.debitPaise) : '-'}
                    </td>
                    <td className="p-2.5 border-r border-line text-right font-num font-bold text-danger">
                      {row.creditPaise > 0 ? formatPaise(row.creditPaise) : '-'}
                    </td>
                    <td className="p-2.5 border-r border-line">
                      {isCleared ? (
                        <span className="font-mono text-success font-semibold">{row.bankClearingDate}</span>
                      ) : (
                        <div className="flex items-center space-x-1">
                          <input
                            type="date"
                            value={currentDate}
                            onChange={(e) => handleDateChange(row.entryId, e.target.value)}
                            className="bg-app border border-line text-xs px-2 py-1 rounded text-fg font-mono focus:border-accent outline-none w-full"
                          />
                        </div>
                      )}
                    </td>
                    <td className="p-2.5 text-center">
                      {isCleared ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-semibold bg-app text-success border border-success">
                            <Check className="w-3 h-3" />
                            <span>Cleared</span>
                          </span>
                          {onUnreconcile && (
                            <button
                              type="button"
                              onClick={() => onUnreconcile(row.entryId)}
                              title="Unreconcile entry"
                              className="p-1 rounded bg-app border border-line text-fg-muted hover:text-danger"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                          {onOpenAdvice && row.creditPaise > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenAdvice(row.voucherId)}
                              title="Payment Advice"
                              className="p-1 rounded bg-app border border-line text-fg-muted hover:text-accent"
                            >
                              <FileText className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={savingId === row.entryId}
                            onClick={() => handleSave(row)}
                            className="px-2.5 py-1 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition shadow flex items-center justify-center space-x-1 flex-1"
                          >
                            <Calendar className="w-3 h-3" />
                            <span>{savingId === row.entryId ? '...' : 'Clear'}</span>
                          </button>
                          {onOpenAdvice && row.creditPaise > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenAdvice(row.voucherId)}
                              title="Payment Advice"
                              className="p-1 rounded bg-app border border-line text-fg-muted hover:text-accent"
                            >
                              <FileText className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
