import React, { useState } from 'react';
import { Scissors, CheckCircle2, AlertCircle, FolderOpen } from 'lucide-react';
import { Ledger } from '../../types';
import { FinancialYear, splitCompanyBooks } from '../../services/financialYearService';
import { formatPaise } from '../../utils/formatters';
import { SmartDateInput } from '../common/SmartDateInput';

interface SplitCompanySectionProps {
  financialYears: FinancialYear[];
  ledgers: Ledger[];
  currentDate: string;
  onOpenSplitCompany: (filePath: string) => Promise<boolean>;
}

/**
 * Splits a continual multi-year company at a chosen date into an older archive
 * file and a new file starting with carried-forward Closing -> Opening balances.
 */
export const SplitCompanySection: React.FC<SplitCompanySectionProps> = ({
  financialYears,
  ledgers,
  currentDate,
  onOpenSplitCompany
}) => {
  const defaultSplit = financialYears[0]?.start_date || `${currentDate.slice(0, 4)}-04-01`;
  const [splitDate, setSplitDate] = useState(defaultSplit);
  const [capitalLedgerId, setCapitalLedgerId] = useState(() => {
    const cap = ledgers.find(
      (l) => l.name.toLowerCase().includes('capital') || l.name.toLowerCase().includes('reserves')
    );
    return cap?.id || '';
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof splitCompanyBooks>> | null>(null);

  const capitalCandidates = ledgers.filter((l) => {
    const g = (l.groupName || '').toLowerCase();
    return g.includes('capital') || g.includes('reserves') || l.name.toLowerCase().includes('capital');
  });

  const handleSplit = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await splitCompanyBooks({
        splitDate,
        capitalLedgerId: capitalLedgerId || undefined
      });
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Split company failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface border border-line rounded-xl p-6 space-y-5">
      <div className="flex items-start gap-3">
        <Scissors className="w-6 h-6 text-accent shrink-0 mt-0.5" />
        <div>
          <h2 className="text-base font-bold font-mono text-fg">Split Company Data (Split Books)</h2>
          <p className="text-xs text-fg-muted mt-1">
            Keep your current multi-year company file intact, and create two separate linked files at the
            selected date: an Archive company for older years and a clean new company starting with exact
            Closing to Opening balances.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-fg-secondary mb-1">
            Split From Date (New FY Start)
          </label>
          <SmartDateInput
            value={splitDate}
            referenceDate={currentDate}
            onChange={(iso) => setSplitDate(iso)}
            ariaLabel="Split From Date"
            className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-xs text-fg font-mono"
          />
          {financialYears.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {financialYears.map((fy) => (
                <button
                  key={fy.id}
                  type="button"
                  onClick={() => setSplitDate(fy.start_date)}
                  className={`px-2 py-0.5 rounded border text-xs font-mono ${
                    splitDate === fy.start_date
                      ? 'bg-accent text-accent-fg border-accent font-bold'
                      : 'bg-app border-line text-fg-muted hover:text-fg'
                  }`}
                >
                  {fy.start_date} ({fy.label})
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-secondary mb-1">
            Transfer Prior Net Profit / Loss To
          </label>
          <select
            value={capitalLedgerId}
            onChange={(e) => setCapitalLedgerId(e.target.value)}
            className="w-full bg-app border border-line rounded px-3 py-2 text-xs text-fg"
          >
            <option value="">Auto-detect Capital / Reserves ledger</option>
            {(capitalCandidates.length > 0 ? capitalCandidates : ledgers).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.groupName})
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded border border-danger bg-app text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div role="status" className="p-4 rounded-lg border border-success bg-app text-xs space-y-2">
          <div className="font-bold text-success flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Company split completed! Your original file was left untouched.</span>
          </div>
          <div className="text-fg-secondary font-mono space-y-1">
            <div>Archive file: {result.archiveFilePath}</div>
            <div>New period file: {result.activeFilePath}</div>
            <div>
              Carried prior Net Profit: {formatPaise(result.carriedNetProfitPaise)} • Stock items updated:{' '}
              {result.stockItemsUpdated}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onOpenSplitCompany(result.activeFilePath)}
            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent text-accent-fg font-bold"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Open New Period Company</span>
          </button>
        </div>
      )}

      <div className="flex justify-end pt-2 border-t border-line">
        <button
          type="button"
          disabled={busy || !/^\d{4}-\d{2}-\d{2}$/.test(splitDate)}
          onClick={() => void handleSplit()}
          className="px-5 py-2 rounded bg-accent text-accent-fg text-xs font-mono font-bold flex items-center gap-2 disabled:opacity-50"
        >
          <Scissors className="w-4 h-4" />
          <span>{busy ? 'Splitting Books...' : 'Split Company Data'}</span>
        </button>
      </div>
    </div>
  );
};
