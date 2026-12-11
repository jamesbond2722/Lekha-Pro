import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Filter } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { taxService } from '../../services/taxService';
import { ModalShell } from '../common/ModalShell';

export interface DueDateItem {
  id: string;
  category: 'GST' | 'TDS' | 'INCOME_TAX' | 'TRUST' | 'ROC';
  title: string;
  period: string;
  dueDate: string;
  description: string;
  status: 'PENDING' | 'FILED' | 'OVERDUE';
  filedOn?: string;
  ackNumber?: string;
}

export const ComplianceCalendarView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { activeCompany, currentDate, setActiveView } = useApp();
  const fyYear = Number((activeCompany?.financialYearStart || currentDate || '').slice(0, 4)) || new Date().getFullYear();
  const fyShort = `${fyYear}-${String((fyYear + 1) % 100).padStart(2, '0')}`;

  const [items, setItems] = useState<DueDateItem[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [selectedItem, setSelectedItem] = useState<DueDateItem | null>(null);
  const [ackNo, setAckNo] = useState('');
  const [filingDate, setFilingDate] = useState(currentDate || new Date().toISOString().slice(0, 10));

  const loadCalendar = async () => {
    try {
      const list = await taxService.getComplianceCalendar(fyYear, currentDate);
      if (Array.isArray(list)) setItems(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCalendar();
  }, [fyYear, currentDate]);

  const filtered = items.filter((item) => {
    if (filterCategory !== 'ALL' && item.category !== filterCategory) return false;
    if (filterStatus === 'PENDING' && item.status !== 'PENDING') return false;
    if (filterStatus === 'OVERDUE' && item.status !== 'OVERDUE') return false;
    if (filterStatus === 'FILED' && item.status !== 'FILED') return false;
    return true;
  });

  const handleMarkFiled = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      await taxService.markComplianceFiled({
        id: selectedItem.id,
        category: selectedItem.category,
        title: selectedItem.title,
        period: selectedItem.period,
        dueDate: selectedItem.dueDate,
        filedOn: filingDate,
        ackNumber: ackNo.trim() || undefined
      });
    } catch { /* fallback */ }
    setItems((prev) =>
      prev.map((i) =>
        i.id === selectedItem.id
          ? { ...i, status: 'FILED', filedOn: filingDate, ackNumber: ackNo.trim() || undefined }
          : i
      )
    );
    setSelectedItem(null);
    setAckNo('');
  };

  const totalFiled = items.filter((i) => i.status === 'FILED').length;
  const totalPending = items.filter((i) => i.status === 'PENDING').length;

  return (
    <div className={embedded ? 'space-y-3 text-fg' : 'h-full min-h-0 bg-app text-fg overflow-y-auto p-4 md:p-5 space-y-4'}>
      {!embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4 rounded-xl border border-line shadow-sm">
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="p-1.5 rounded-lg bg-surface-subtle hover:bg-app hover:border-accent border border-line text-fg-secondary hover:text-fg transition"
              title="Back to Home (Esc)"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0">
              <Calendar className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-base font-bold text-fg">
                Statutory Compliance &amp; Due Date Calendar (FY {fyShort})
              </h1>
              <p className="text-xs text-fg-muted">
                Track GSTR-1, GSTR-3B, TDS Challans, Form 26Q, Advance Tax and ITR Filings
                {fyYear >= 2026 ? ' · Dual Income-Tax Act 2025 / 1961 refs active' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 text-xs">
            <div className="bg-app border border-success px-3 py-1.5 rounded text-success font-mono font-bold">
              {totalFiled} Filed
            </div>
            <div className="bg-app border border-accent px-3 py-1.5 rounded text-accent font-mono font-bold">
              {totalPending} Upcoming
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-surface px-3.5 py-2.5 rounded-xl border border-line text-xs">
          <span className="font-semibold text-fg">Monthly Return Due Dates (FY {fyShort})</span>
          <div className="flex items-center space-x-2">
            <span className="bg-app border border-success px-2.5 py-0.5 rounded text-success font-mono font-bold">
              {totalFiled} Filed
            </span>
            <span className="bg-app border border-accent px-2.5 py-0.5 rounded text-accent font-mono font-bold">
              {totalPending} Upcoming
            </span>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-app p-2.5 rounded border border-line text-xs">
        <div className="flex items-center space-x-1.5 text-fg-muted">
          <Filter className="w-3.5 h-3.5" />
          <span>Category:</span>
        </div>
        {['ALL', 'GST', 'TDS', 'INCOME_TAX', 'TRUST'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCategory(cat)}
            className={`px-2.5 py-1 rounded font-mono transition ${
              filterCategory === cat ? 'bg-accent text-accent-fg font-bold' : 'text-fg-muted hover:bg-surface'
            }`}
          >
            {cat}
          </button>
        ))}

        <div className="ml-auto flex items-center space-x-1.5">
          <span className="text-fg-muted">Status:</span>
          {['ALL', 'PENDING', 'OVERDUE', 'FILED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-2.5 py-1 rounded font-mono transition ${
                filterStatus === st ? 'bg-accent text-accent-fg font-bold' : 'text-fg-muted hover:bg-surface'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar List */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5 border-r border-line w-32">Statutory Due Date</th>
              <th className="p-2.5 border-r border-line w-24 text-center">Category</th>
              <th className="p-2.5 border-r border-line">Compliance Task & Return</th>
              <th className="p-2.5 border-r border-line w-32">Period</th>
              <th className="p-2.5 border-r border-line w-28 text-center">Status</th>
              <th className="p-2.5 text-center w-36">Action / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-fg-muted">
                  No statutory due dates configured yet. Due dates will be listed here once the statutory calendar data is added.
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-fg-muted">
                  No due dates match the selected filters.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-surface transition">
                  <td className="p-2.5 border-r border-line font-mono font-bold text-accent">{item.dueDate}</td>
                  <td className="p-2.5 border-r border-line text-center font-mono">
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-surface text-fg">
                      {item.category}
                    </span>
                  </td>
                  <td className="p-2.5 border-r border-line">
                    <div className="font-semibold text-fg">{item.title}</div>
                    <div className="text-[11px] text-fg-muted">{item.description}</div>
                  </td>
                  <td className="p-2.5 border-r border-line font-mono text-fg-muted">{item.period}</td>
                  <td className="p-2.5 border-r border-line text-center">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                      item.status === 'FILED' ? 'bg-app text-success border border-success' : 'bg-app text-accent border border-accent'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="p-2.5 text-center">
                    {item.status === 'FILED' ? (
                      <div className="text-[11px] font-mono text-success">
                        Filed: {item.filedOn} <br />
                        <span className="text-fg-muted">{item.ackNumber || 'Ack not recorded'}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setSelectedItem(item); setAckNo(''); }}
                        className="px-2.5 py-1 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition"
                      >
                        Mark as Filed
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal to Mark as Filed */}
      <ModalShell
        isOpen={Boolean(selectedItem)}
        onDismiss={() => setSelectedItem(null)}
        ariaLabel={selectedItem ? `Record Filing: ${selectedItem.title}` : 'Record Filing'}
        maxWidthClass="max-w-md"
        panelClassName="border-accent rounded-lg"
      >
        {selectedItem && (
          <div className="p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-accent uppercase font-mono">
              Record Filing: {selectedItem.title}
            </h3>
            <form onSubmit={handleMarkFiled} className="space-y-3">
              <div>
                <label className="block text-fg-muted mb-1">Filing Date *</label>
                <input
                  type="date"
                  required
                  value={filingDate}
                  onChange={(e) => setFilingDate(e.target.value)}
                  className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
                />
              </div>
              <div>
                <label className="block text-fg-muted mb-1">ARN / Challan CIN / Ack Number (optional)</label>
                <input
                  type="text"
                  placeholder="Enter the acknowledgement number you received"
                  value={ackNo}
                  onChange={(e) => setAckNo(e.target.value)}
                  className="w-full bg-app border border-line p-2 rounded text-fg font-mono"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="px-3 py-1.5 bg-surface hover:bg-app text-fg rounded font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded"
                >
                  Save Filing Status
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
