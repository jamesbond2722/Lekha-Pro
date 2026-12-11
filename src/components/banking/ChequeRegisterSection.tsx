import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import type { ChequeBook } from '../../../electron/engine/banking/types';
import { BookOpen, FileText, Plus, Printer, SlidersHorizontal } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

export interface ChequeItem {
  id: string;
  chequeNo: string;
  bankName: string;
  payee: string;
  date: string;
  amountPaise: number;
  status: 'ISSUED' | 'CLEARED' | 'BOUNCED' | 'CANCELLED';
  clearingDate?: string;
  bounceReason?: string;
  voucherId?: string;
  chequeBookId?: string;
}

interface ChequeRegisterSectionProps {
  cheques: ChequeItem[];
  chequeBooks?: ChequeBook[];
  onIssueCheque: (data: {
    chequeNo: string;
    payee: string;
    date: string;
    amountPaise: number;
    chequeBookId?: string;
  }) => Promise<void>;
  onUpdateStatus: (
    id: string,
    status: 'CLEARED' | 'BOUNCED' | 'CANCELLED',
    opts?: { reason?: string }
  ) => Promise<void>;
  onOpenNewBook?: () => void;
  onPrintCheque?: (cheque: ChequeItem | null) => void;
  onBounceClick?: (cheque: ChequeItem) => void;
  onOpenAdvice?: (voucherId: string) => void;
}

export const ChequeRegisterSection: React.FC<ChequeRegisterSectionProps> = ({
  cheques,
  chequeBooks = [],
  onIssueCheque,
  onUpdateStatus,
  onOpenNewBook,
  onPrintCheque,
  onBounceClick,
  onOpenAdvice
}) => {
  const activeBooks = chequeBooks.filter((b) => b.status === 'active');
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [chequeNo, setChequeNo] = useState('');
  const [payee, setPayee] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amountRupees, setAmountRupees] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openIssueDialog = () => {
    const firstActive = activeBooks[0];
    if (firstActive) {
      setSelectedBookId(firstActive.id);
      setChequeNo(String(firstActive.next_cheque_no).padStart(firstActive.width || 6, '0'));
    } else {
      setSelectedBookId('');
      setChequeNo('');
    }
    setShowIssueModal(true);
  };

  const handleBookSelect = (bookId: string) => {
    setSelectedBookId(bookId);
    const chosen = activeBooks.find((b) => b.id === bookId);
    if (chosen) {
      setChequeNo(String(chosen.next_cheque_no).padStart(chosen.width || 6, '0'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round(parseFloat(amountRupees || '0') * 100);
    if (!chequeNo.trim() || !payee.trim() || paise <= 0) return;

    setIsSubmitting(true);
    try {
      await onIssueCheque({
        chequeNo,
        payee,
        date,
        amountPaise: paise,
        chequeBookId: selectedBookId || undefined
      });
      setShowIssueModal(false);
      setChequeNo('');
      setPayee('');
      setAmountRupees('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2 bg-surface p-3 rounded border border-line">
        <div>
          <h3 className="text-sm font-bold text-accent font-mono uppercase">Cheque Book &amp; Register</h3>
          <p className="text-xs text-fg-muted">Track cheque books, print CTS-2010 cheques, clearing dates &amp; bounces</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onPrintCheque && (
            <button type="button" onClick={() => onPrintCheque(null)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-app border border-line hover:border-accent text-fg font-semibold rounded text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
              <span>Calibrate Print</span>
            </button>
          )}
          {onOpenNewBook && (
            <button type="button" onClick={onOpenNewBook}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-app border border-line hover:border-accent text-fg font-semibold rounded text-xs">
              <BookOpen className="w-3.5 h-3.5 text-accent" />
              <span>+ New Cheque Book</span>
            </button>
          )}
          <button type="button" onClick={openIssueDialog}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition shadow">
            <Plus className="w-4 h-4" />
            <span>Record Issued Cheque</span>
          </button>
        </div>
      </div>

      {chequeBooks.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {chequeBooks.map((book) => {
            const remaining = Math.max(0, book.series_to - book.next_cheque_no + 1);
            return (
              <div key={book.id} className="bg-surface border border-line rounded px-3 py-1.5 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-accent" />
                <span className="font-semibold text-fg">{book.book_name || 'Cheque Book'}</span>
                <span className="font-mono text-fg-muted">
                  Next: {String(book.next_cheque_no).padStart(book.width || 6, '0')} • {remaining} left
                </span>
                <span className={`px-1.5 py-0.5 rounded uppercase text-[10px] font-bold ${
                  book.status === 'active' ? 'bg-app text-success border border-success' : 'bg-app text-fg-muted border border-line'
                }`}>
                  {book.status}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5 border-r border-line w-28">Cheque No</th>
              <th className="p-2.5 border-r border-line w-24">Date</th>
              <th className="p-2.5 border-r border-line">Payee / Beneficiary</th>
              <th className="p-2.5 border-r border-line text-right w-32">Amount</th>
              <th className="p-2.5 border-r border-line w-28 text-center">Status</th>
              <th className="p-2.5 text-center w-52">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            {cheques.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-fg-muted">
                  No cheques recorded yet. Click &quot;Record Issued Cheque&quot; to add one.
                </td>
              </tr>
            ) : (
              cheques.map((c) => (
                <tr key={c.id} className="hover:bg-surface transition">
                  <td className="p-2.5 border-r border-line font-mono font-bold text-accent">{c.chequeNo}</td>
                  <td className="p-2.5 border-r border-line font-mono">{c.date}</td>
                  <td className="p-2.5 border-r border-line font-semibold">
                    <div>{c.payee}</div>
                    {c.bounceReason && <div className="text-[11px] text-danger">{c.bounceReason}</div>}
                  </td>
                  <td className="p-2.5 border-r border-line text-right font-num font-bold text-fg">
                    {formatPaise(c.amountPaise)}
                  </td>
                  <td className="p-2.5 border-r border-line text-center">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                      c.status === 'CLEARED' ? 'bg-app text-success border border-success' :
                      c.status === 'BOUNCED' ? 'bg-app text-danger border border-danger' :
                      c.status === 'CANCELLED' ? 'bg-surface text-fg-muted border border-line' :
                      'bg-app text-accent border border-accent'
                    }`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="p-2.5 text-center space-x-1">
                    {onPrintCheque && (
                      <button type="button" onClick={() => onPrintCheque(c)} title="Print Cheque"
                        className="px-2 py-0.5 bg-app border border-line text-fg rounded text-xs hover:border-accent inline-flex items-center gap-1">
                        <Printer className="w-3 h-3" />
                        <span>Print</span>
                      </button>
                    )}
                    {c.voucherId && onOpenAdvice && (
                      <button type="button" onClick={() => onOpenAdvice(c.voucherId!)} title="Payment Advice"
                        className="px-2 py-0.5 bg-app border border-line text-fg rounded text-xs hover:border-accent inline-flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                      </button>
                    )}
                    {c.status === 'ISSUED' && (
                      <>
                        <button type="button" onClick={() => void onUpdateStatus(c.id, 'CLEARED')} title="Mark Cleared"
                          className="px-2 py-0.5 bg-app border border-success text-success rounded text-xs font-semibold hover:bg-surface">
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => onBounceClick ? onBounceClick(c) : void onUpdateStatus(c.id, 'BOUNCED', { reason: 'Insufficient Funds' })}
                          title="Mark Bounced"
                          className="px-2 py-0.5 bg-app border border-danger text-danger rounded text-xs font-semibold hover:bg-surface"
                        >
                          Bounce
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ModalShell
        isOpen={showIssueModal}
        onDismiss={() => setShowIssueModal(false)}
        ariaLabel="Record Issued Cheque"
        maxWidthClass="max-w-md"
        panelClassName="border-accent rounded-lg"
      >
        <div className="p-5 space-y-4">
          <h3 className="text-sm font-bold text-accent uppercase font-mono">Record Issued Cheque</h3>
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {activeBooks.length > 0 && (
                <div>
                  <label className="block text-fg-muted mb-1">Cheque Book (Auto-Leaf)</label>
                  <select value={selectedBookId} onChange={(e) => handleBookSelect(e.target.value)}
                    className="w-full bg-app border border-line p-2 rounded text-fg font-mono">
                    <option value="">Manual Cheque Number</option>
                    {activeBooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.book_name || 'Book'} (Next #{String(b.next_cheque_no).padStart(b.width || 6, '0')})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-fg-muted mb-1">Cheque Number *</label>
                <input type="text" required placeholder="e.g. 000125" value={chequeNo}
                  onChange={(e) => setChequeNo(e.target.value)}
                  className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
              </div>
              <div>
                <label className="block text-fg-muted mb-1">Payee / Beneficiary Name *</label>
                <input type="text" required placeholder="e.g. Reliance Petrochemicals Ltd" value={payee}
                  onChange={(e) => setPayee(e.target.value)}
                  className="w-full bg-app border border-line p-2 rounded text-fg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-fg-muted mb-1">Date *</label>
                  <input type="date" required value={date} onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
                </div>
                <div>
                  <label className="block text-fg-muted mb-1">Amount (₹) *</label>
                  <NumericTextInput maxDecimals={2} required placeholder="25000.00" value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setShowIssueModal(false)}
                  className="px-3 py-1.5 bg-surface hover:bg-app text-fg rounded font-semibold">Cancel</button>
                <button type="submit" disabled={isSubmitting}
                  className="px-4 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded">
                  {isSubmitting ? 'Saving...' : 'Save Cheque'}
                </button>
              </div>
            </form>
          </div>
      </ModalShell>
    </div>
  );
};
