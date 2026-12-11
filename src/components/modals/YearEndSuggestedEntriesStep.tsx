import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FilePlus2 } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import type { SuggestedEntry } from '../../../electron/engine/yearEnd/suggestionEngine';
import type { DepreciationComparisonSummary } from '../../../electron/engine/yearEnd/depreciationSuggestionProvider';

interface YearEndSuggestedEntriesStepProps {
  suggestions: SuggestedEntry[];
  comparison: DepreciationComparisonSummary | null;
  selectedBasis: 'books' | 'income_tax';
  onChangeBasis: (basis: 'books' | 'income_tax') => void;
  postingId: string | null;
  onPostSuggestion: (suggestion: SuggestedEntry) => Promise<void>;
  onBack: () => void;
  onNext: () => void;
}

export const YearEndSuggestedEntriesStep: React.FC<YearEndSuggestedEntriesStepProps> = ({
  suggestions,
  comparison,
  selectedBasis,
  onChangeBasis,
  postingId,
  onPostSuggestion,
  onBack,
  onNext
}) => {
  const { tr } = useTranslation();

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-fg-muted">
            {tr('Year-End Suggested Adjusting Entries')}
          </h3>
          <p className="text-fg-muted">
            {tr('Review suggested depreciation and closing adjustments. Nothing posts without your click.')}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-app p-1 rounded-lg border border-line">
          <button
            type="button"
            onClick={() => onChangeBasis('books')}
            className={`px-3 py-1 rounded font-medium ${selectedBasis === 'books' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary'}`}
          >
            {tr('My Books Schedule')}
          </button>
          <button
            type="button"
            onClick={() => onChangeBasis('income_tax')}
            className={`px-3 py-1 rounded font-medium ${selectedBasis === 'income_tax' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary'}`}
          >
            {tr('Income-Tax Schedule')}
          </button>
        </div>
      </div>

      {comparison && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-lg bg-app border border-line">
          <div>
            <div className="text-fg-muted">{tr('Books Depreciation')}</div>
            <div className="text-sm font-bold font-num text-fg">{formatPaise(comparison.booksDepreciationPaise)}</div>
          </div>
          <div>
            <div className="text-fg-muted">{tr('Income-Tax Depreciation')}</div>
            <div className="text-sm font-bold font-num text-fg">{formatPaise(comparison.incomeTaxDepreciationPaise)}</div>
          </div>
          <div>
            <div className="text-fg-muted">{tr('Already Booked / Timing Diff')}</div>
            <div className="text-sm font-bold font-num text-accent">
              {formatPaise(comparison.alreadyBookedPaise)} / {formatPaise(comparison.differencePaise)}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {suggestions.map((s) => (
          <div key={s.id} className="p-4 rounded-lg bg-app border border-line space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-bold text-fg flex items-center gap-2">
                  <span>{s.title}</span>
                  <span className={`px-2 py-0.5 rounded font-semibold ${
                    s.status === 'posted' || s.status === 'not_needed'
                      ? 'bg-success-soft text-success'
                      : 'bg-warning-soft text-warning'
                  }`}>
                    {s.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-fg-muted mt-0.5">{s.whyInPlainEnglish}</p>
              </div>

              {s.status === 'suggested' ? (
                <button
                  type="button"
                  disabled={postingId === s.id}
                  onClick={() => onPostSuggestion(s)}
                  className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>{postingId === s.id ? tr('Posting...') : tr('Post this entry')}</span>
                </button>
              ) : s.status === 'posted' ? (
                <span className="flex items-center gap-1 text-success font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{tr('Posted')} ({s.postedVoucherNumber})</span>
                </span>
              ) : null}
            </div>

            {s.proposedLines.length > 0 && (
              <table className="w-full text-left border-collapse border border-line rounded overflow-hidden">
                <thead className="bg-surface text-fg-muted border-b border-line">
                  <tr>
                    <th className="p-2">{tr('Dr/Cr')}</th>
                    <th className="p-2">{tr('Ledger')}</th>
                    <th className="p-2 text-right">{tr('Amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-surface">
                  {s.proposedLines.map((line, idx) => (
                    <tr key={`${line.ledgerId}_${idx}`}>
                      <td className="p-2 font-bold text-accent">{line.type}</td>
                      <td className="p-2 text-fg">{line.ledgerName}</td>
                      <td className="p-2 text-right font-num">{formatPaise(line.amountPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-between pt-3">
        <button type="button" onClick={onBack} className="px-4 py-2 rounded bg-surface border border-line text-fg-muted flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{tr('Back')}</span>
        </button>
        <button type="button" onClick={onNext} className="px-5 py-2 rounded bg-surface border border-line text-fg font-bold flex items-center gap-1.5">
          <span>{tr('Proceed to Next FY Settings')}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
