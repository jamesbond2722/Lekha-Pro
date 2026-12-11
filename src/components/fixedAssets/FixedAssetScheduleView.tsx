import React, { useState } from 'react';
import { Building2, CheckCircle2, AlertTriangle, FileSpreadsheet, Settings2, ArrowRight } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { formatDualSection, type ResolvedTaxAct } from '../../shared/incomeTaxActMap';
import { useTranslation } from '../../i18n/LanguageContext';
import type { FixedAssetSourceSnapshot } from '../../../electron/engine/fixedAssets/fixedAssetSource';
import type { ItDepreciationScheduleResult } from '../../../electron/engine/fixedAssets/itDepreciationEngine';
import type { BooksDepreciationScheduleResult } from '../../../electron/engine/fixedAssets/booksDepreciationEngine';
import { AssetLedgerMappingModal } from './AssetLedgerMappingModal';

interface FixedAssetScheduleViewProps {
  snapshot: FixedAssetSourceSnapshot;
  itSchedule: ItDepreciationScheduleResult;
  booksSchedule: BooksDepreciationScheduleResult;
  actMode?: ResolvedTaxAct;
  onSaveMappings: (updates: Array<{ ledgerId: string; itBlockCode: string; itRateBp: number; booksMethod: 'SLM' | 'WDV' | 'NONE'; booksRateBp: number }>) => Promise<void>;
  onOpenYearEndClosing?: () => void;
}

export const FixedAssetScheduleView: React.FC<FixedAssetScheduleViewProps> = ({
  snapshot,
  itSchedule,
  booksSchedule,
  actMode = 'both',
  onSaveMappings,
  onOpenYearEndClosing
}) => {
  const { tr } = useTranslation();
  const [viewMode, setViewMode] = useState<'books' | 'income_tax' | 'itr_return'>('books');
  const [showMappingModal, setShowMappingModal] = useState(false);

  const bookedPaise = snapshot.rows.reduce((sum, r) => sum + r.bookedDepreciationPaise, 0);

  return (
    <div className="h-full min-h-0 bg-app text-fg overflow-y-auto p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3.5 rounded-xl border border-line">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-lg bg-accent-soft text-accent">
            <Building2 className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-fg">{tr('Fixed Assets & Depreciation Schedule')}</h1>
            <p className="text-fg-muted">
              {tr('Read-only schedule auto-fetched from Balance Sheet fixed-asset ledgers')} ({snapshot.fyId})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-app p-1 rounded-lg border border-line">
            <button
              type="button"
              onClick={() => setViewMode('books')}
              className={`px-3 py-1.5 rounded font-medium ${viewMode === 'books' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary hover:text-fg'}`}
            >
              {tr('Books Schedule')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('income_tax')}
              className={`px-3 py-1.5 rounded font-medium ${viewMode === 'income_tax' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary hover:text-fg'}`}
            >
              {tr('Income Tax')} ({formatDualSection('32', actMode)})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('itr_return')}
              className={`px-3 py-1.5 rounded font-medium flex items-center gap-1 ${viewMode === 'itr_return' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary hover:text-fg'}`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{tr('ITR Return Layout')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMappingModal(true)}
            className="px-3 py-1.5 rounded-lg bg-surface-subtle border border-line text-fg hover:border-accent flex items-center gap-1.5 font-medium"
          >
            <Settings2 className="w-3.5 h-3.5 text-accent" />
            <span>{tr('Map Ledgers')}</span>
            {snapshot.unmappedCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-warning-soft text-warning font-bold">
                {snapshot.unmappedCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border ${
        snapshot.isReconciled ? 'bg-success-soft border-success/40 text-success' : 'bg-danger-soft border-danger/40 text-danger'
      }`}>
        <div className="flex items-center gap-2 font-medium">
          {snapshot.isReconciled ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>
            {tr('Schedule total vs Balance Sheet')}: {tr('difference')} {formatPaise(snapshot.reconciliationDiffPaise)}
          </span>
        </div>
        <div className="flex items-center gap-4 text-fg">
          <span>{tr('Books Dep')}: <strong className="font-num">{formatPaise(booksSchedule.totalDepreciationPaise)}</strong></span>
          <span>{tr('IT Dep')}: <strong className="font-num">{formatPaise(itSchedule.totalAllowableDepreciationPaise)}</strong></span>
          <span>{tr('Booked')}: <strong className="font-num">{formatPaise(bookedPaise)}</strong></span>
          {onOpenYearEndClosing && (
            <button
              type="button"
              onClick={onOpenYearEndClosing}
              className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold flex items-center gap-1"
            >
              <span>{tr('Year-End Entry')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="bg-surface border border-line rounded-xl overflow-x-auto">
        {viewMode === 'books' ? (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle text-fg-muted border-b border-line">
              <tr>
                <th className="p-2.5">{tr('Fixed Asset Ledger')}</th>
                <th className="p-2.5 text-center">{tr('Method / Rate')}</th>
                <th className="p-2.5 text-right">{tr('Opening')}</th>
                <th className="p-2.5 text-right">{tr('Additions')}</th>
                <th className="p-2.5 text-right">{tr('Deductions')}</th>
                <th className="p-2.5 text-right">{tr('Books Dep')}</th>
                <th className="p-2.5 text-right">{tr('Net Block')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {booksSchedule.rows.map((r) => (
                <tr key={r.ledgerId} className="hover:bg-surface-subtle">
                  <td className="p-2.5 font-medium text-fg">{r.ledgerName}</td>
                  <td className="p-2.5 text-center text-fg-secondary">{r.method} {(r.rateBp / 100).toFixed(1)}%</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(r.grossOpeningPaise)}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(r.additionsPaise)}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(r.deductionsPaise)}</td>
                  <td className="p-2.5 text-right font-num text-danger font-semibold">{formatPaise(r.depreciationForYearPaise)}</td>
                  <td className="p-2.5 text-right font-num text-success font-semibold">{formatPaise(r.netClosingPaise)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-surface-subtle font-bold border-t border-line">
              <tr>
                <td className="p-2.5" colSpan={2}>{tr('Total (Books Schedule)')}</td>
                <td className="p-2.5 text-right font-num">{formatPaise(booksSchedule.totalGrossOpeningPaise)}</td>
                <td className="p-2.5 text-right font-num">{formatPaise(booksSchedule.totalAdditionsPaise)}</td>
                <td className="p-2.5 text-right font-num">{formatPaise(booksSchedule.totalDeductionsPaise)}</td>
                <td className="p-2.5 text-right font-num text-danger">{formatPaise(booksSchedule.totalDepreciationPaise)}</td>
                <td className="p-2.5 text-right font-num text-success">{formatPaise(booksSchedule.totalNetClosingPaise)}</td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle text-fg-muted border-b border-line">
              <tr>
                <th className="p-2.5">{tr('IT Block')}</th>
                <th className="p-2.5 text-center">{tr('Rate')}</th>
                <th className="p-2.5 text-right">{tr('Opening WDV')}</th>
                <th className="p-2.5 text-right">{tr('Add ≥180d')}</th>
                <th className="p-2.5 text-right">{tr('Add <180d')}</th>
                <th className="p-2.5 text-right">{tr('Deletions')}</th>
                {viewMode === 'itr_return' && (
                  <>
                    <th className="p-2.5 text-right">{tr('Full Base')}</th>
                    <th className="p-2.5 text-right">{tr('Half Base')}</th>
                  </>
                )}
                <th className="p-2.5 text-right">{tr('Allowable Dep')}</th>
                <th className="p-2.5 text-right">{tr('Closing WDV')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {itSchedule.blocks.map((b) => (
                <tr key={b.blockCode} className="hover:bg-surface-subtle">
                  <td className="p-2.5 font-medium text-fg">{b.blockName}</td>
                  <td className="p-2.5 text-center text-accent font-semibold">{(b.rateBp / 100).toFixed(1)}%</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(b.openingWdvPaise)}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(b.additionsFullPaise)}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(b.additionsHalfPaise)}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(b.deletionsPaise)}</td>
                  {viewMode === 'itr_return' && (
                    <>
                      <td className="p-2.5 text-right font-num">{formatPaise(b.netFullBasePaise)}</td>
                      <td className="p-2.5 text-right font-num">{formatPaise(b.netHalfBasePaise)}</td>
                    </>
                  )}
                  <td className="p-2.5 text-right font-num text-danger font-semibold">{formatPaise(b.totalDepreciationPaise)}</td>
                  <td className="p-2.5 text-right font-num text-success font-semibold">{formatPaise(b.closingWdvPaise)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-surface-subtle font-bold border-t border-line">
              <tr>
                <td className="p-2.5" colSpan={2}>{tr('Total (Income Tax Schedule)')}</td>
                <td className="p-2.5 text-right font-num">{formatPaise(itSchedule.totalOpeningWdvPaise)}</td>
                <td className="p-2.5 text-right font-num" colSpan={2}>{formatPaise(itSchedule.totalAdditionsPaise)}</td>
                <td className="p-2.5 text-right font-num">{formatPaise(itSchedule.totalDeletionsPaise)}</td>
                {viewMode === 'itr_return' && <td colSpan={2} />}
                <td className="p-2.5 text-right font-num text-danger">{formatPaise(itSchedule.totalAllowableDepreciationPaise)}</td>
                <td className="p-2.5 text-right font-num text-success">{formatPaise(itSchedule.totalClosingWdvPaise)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {showMappingModal && (
        <AssetLedgerMappingModal
          rows={snapshot.rows.filter((r) => !r.isAccumulatedDepLedger)}
          onClose={() => setShowMappingModal(false)}
          onSave={async (updates) => {
            await onSaveMappings(updates);
            setShowMappingModal(false);
          }}
        />
      )}
    </div>
  );
};
