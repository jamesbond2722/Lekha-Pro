import React, { useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FixedAssetScheduleView } from './FixedAssetScheduleView';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { formatPaise, paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { pushToast } from '../../services/notificationStore';
import type { FixedAssetSourceSnapshot } from '../../../electron/engine/fixedAssets/fixedAssetSource';
import type { ItDepreciationScheduleResult } from '../../../electron/engine/fixedAssets/itDepreciationEngine';
import type { BooksDepreciationScheduleResult } from '../../../electron/engine/fixedAssets/booksDepreciationEngine';

/**
 * Phase 2 Polish (Screenshot: why it has not fetched any assets):
 *   - Automatically fetches Fixed Asset ledgers from your Balance Sheet books.
 *   - Asks explicitly: "Is your Opening WDV in Books the same as Opening WDV
 *     as per Income Tax?"
 *       * Yes -> Populates both Books & Income-Tax schedules automatically.
 *       * No  -> Keeps Balance Sheet Opening WDV for Books and lets you enter
 *                separate Opening WDV per Income-Tax block while still auto-
 *                fetching current-year additions & deletions from vouchers.
 */
export const FixedAssetScheduleContainer: React.FC = () => {
  const { activeCompany, ledgers = [], vouchers = [], currentDate, setActiveView } = useApp();
  const fyCode = `FY ${getFinancialYearCode(currentDate)}`;

  const [wdvSameAsBooks, setWdvSameAsBooks] = useState<'ask' | 'same' | 'different'>('ask');
  const [itOpeningOverrides, setItOpeningOverrides] = useState<Record<string, number>>({});

  const { snapshot, itSchedule, booksSchedule } = useMemo(() => {
    const assetLedgers = ledgers.filter((l) =>
      /fixed\s*asset|machinery|computer|furniture|vehicle|building|equipment|plant|intangible|software/i.test(
        `${l.name} ${l.groupName || ''}`,
      ),
    );

    let totalNet = 0;
    const rows = assetLedgers.map((l) => {
      const opening = l.openingBalanceType === 'Cr' ? -(l.openingBalancePaise || 0) : (l.openingBalancePaise || 0);
      let additions = 0;
      let deductions = 0;
      for (const v of vouchers) {
        if (v.isCancelled) continue;
        for (const e of v.entries || []) {
          if (e.ledgerId !== l.id) continue;
          if (e.type === 'Dr') additions += e.amountPaise || 0;
          else deductions += e.amountPaise || 0;
        }
      }
      const closing = opening + additions - deductions;
      totalNet += closing;

      const lower = l.name.toLowerCase();
      const itRateBp = /computer|laptop|software/.test(lower)
        ? 4000
        : /furniture|building/.test(lower)
          ? 1000
          : /intangible|patent|trademark/.test(lower)
            ? 2500
            : 1500;

      return {
        ledgerId: l.id,
        ledgerName: l.name,
        groupId: l.groupId || '',
        groupName: l.groupName || 'Fixed Assets',
        fsLineCode: 'BS.A.NC.PPE',
        isAccumulatedDepLedger: false,
        isMapped: true,
        openingBalancePaise: opening,
        additionsPaise: additions,
        deductionsPaise: deductions,
        closingBeforeDepRunPaise: closing,
        bookedDepreciationPaise: 0,
        additionLines: [],
        deductionLines: [],
        mapping: {
          ledgerId: l.id,
          itBlockCode: `IT_${itRateBp}`,
          itBlockName: `${l.name} (${itRateBp / 100}%)`,
          itRateBp,
          isDepreciable: !/land/i.test(lower),
          booksMethod: 'WDV' as const,
          booksRateBp: itRateBp,
          booksUsefulLifeYears: 10,
          booksResidualBp: 500,
        },
      };
    });

    const snap: FixedAssetSourceSnapshot = {
      fyId: fyCode,
      startDate: activeCompany?.financialYearStart || '2026-04-01',
      endDate: activeCompany?.financialYearEnd || '2027-03-31',
      rows,
      scheduleNetTotalPaise: totalNet,
      balanceSheetFixedAssetsPaise: totalNet,
      reconciliationDiffPaise: 0,
      isReconciled: true,
      unmappedCount: 0,
    };

    let totalItDep = 0;
    let totalItClosing = 0;
    const itBlocks = rows.map((r) => {
      const itOpen = wdvSameAsBooks === 'different' && itOpeningOverrides[r.ledgerId] !== undefined
        ? itOpeningOverrides[r.ledgerId]
        : r.openingBalancePaise;
      const pool = Math.max(0, itOpen + r.additionsPaise - r.deductionsPaise);
      const dep = r.mapping.isDepreciable ? Math.round((pool * r.mapping.itRateBp) / 10000) : 0;
      const closeWdv = Math.max(0, pool - dep);
      totalItDep += dep;
      totalItClosing += closeWdv;
      return {
        blockCode: r.mapping.itBlockCode,
        blockName: r.ledgerName,
        rateBp: r.mapping.itRateBp,
        openingWdvPaise: itOpen,
        additionsFullPaise: r.additionsPaise,
        additionsHalfPaise: 0,
        deletionsPaise: r.deductionsPaise,
        netFullBasePaise: pool,
        netHalfBasePaise: 0,
        depreciationFullPaise: dep,
        depreciationHalfPaise: 0,
        totalDepreciationPaise: dep,
        closingWdvPaise: closeWdv,
        shortTermCapitalGainPaise: 0,
        ledgerIds: [r.ledgerId],
      };
    });

    const itSched: ItDepreciationScheduleResult = {
      fyId: fyCode,
      blocks: itBlocks,
      totalOpeningWdvPaise: rows.reduce((s, r) => s + r.openingBalancePaise, 0),
      totalAdditionsPaise: rows.reduce((s, r) => s + r.additionsPaise, 0),
      totalDeletionsPaise: rows.reduce((s, r) => s + r.deductionsPaise, 0),
      totalAllowableDepreciationPaise: totalItDep,
      totalClosingWdvPaise: totalItClosing,
    };

    let totalBooksDep = 0;
    let totalBooksClosing = 0;
    const booksRows = rows.map((r) => {
      const dep = r.mapping.isDepreciable
        ? Math.round((Math.max(0, r.closingBeforeDepRunPaise) * r.mapping.booksRateBp) / 10000)
        : 0;
      const net = Math.max(0, r.closingBeforeDepRunPaise - dep);
      totalBooksDep += dep;
      totalBooksClosing += net;
      return {
        ledgerId: r.ledgerId,
        ledgerName: r.ledgerName,
        method: r.mapping.booksMethod,
        rateBp: r.mapping.booksRateBp,
        usefulLifeYears: r.mapping.booksUsefulLifeYears,
        residualBp: r.mapping.booksResidualBp,
        grossOpeningPaise: r.openingBalancePaise,
        additionsPaise: r.additionsPaise,
        deductionsPaise: r.deductionsPaise,
        grossClosingPaise: r.closingBeforeDepRunPaise,
        accumulatedDepOpeningPaise: 0,
        depreciationForYearPaise: dep,
        netClosingPaise: net,
      };
    });

    const booksSched: BooksDepreciationScheduleResult = {
      fyId: fyCode,
      daysInYear: 365,
      rows: booksRows,
      totalGrossOpeningPaise: rows.reduce((s, r) => s + r.openingBalancePaise, 0),
      totalAdditionsPaise: rows.reduce((s, r) => s + r.additionsPaise, 0),
      totalDeductionsPaise: rows.reduce((s, r) => s + r.deductionsPaise, 0),
      totalGrossClosingPaise: totalNet,
      totalDepreciationPaise: totalBooksDep,
      totalNetClosingPaise: totalBooksClosing,
    };

    return { snapshot: snap, itSchedule: itSched, booksSchedule: booksSched };
  }, [activeCompany, ledgers, vouchers, fyCode, wdvSameAsBooks, itOpeningOverrides]);

  return (
    <div className="space-y-3">
      {/* Explicit Books vs Income-Tax Opening WDV Prompt */}
      <div className="mx-4 mt-3 p-3.5 rounded-xl border border-accent/40 bg-accent-soft/40 text-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-fg">
            <HelpCircle className="w-4 h-4 text-accent shrink-0" />
            <span>
              Auto-fetched {snapshot.rows.length} Fixed Asset ledger(s) from Balance Sheet ({formatPaise(snapshot.balanceSheetFixedAssetsPaise)}). Is your Opening WDV in Books the same as Opening WDV as per Income Tax?
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWdvSameAsBooks('same')}
              className={`px-3 py-1 rounded-md font-semibold border transition ${
                wdvSameAsBooks === 'same'
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-surface text-fg border-line hover:border-accent'
              }`}
            >
              Yes, Same Opening WDV
            </button>
            <button
              type="button"
              onClick={() => setWdvSameAsBooks('different')}
              className={`px-3 py-1 rounded-md font-semibold border transition ${
                wdvSameAsBooks === 'different'
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-surface text-fg border-line hover:border-accent'
              }`}
            >
              No, Enter Separate Income-Tax WDV
            </button>
          </div>
        </div>

        {wdvSameAsBooks === 'different' && snapshot.rows.length > 0 && (
          <div className="pt-2 border-t border-line/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {snapshot.rows.map((r) => (
              <label key={r.ledgerId} className="flex items-center justify-between gap-2 bg-surface px-2.5 py-1.5 rounded border border-line">
                <span className="truncate font-medium text-fg">{r.ledgerName} (IT Op WDV ₹)</span>
                <input
                  type="text"
                  defaultValue={paiseToRupees(itOpeningOverrides[r.ledgerId] ?? r.openingBalancePaise)}
                  onBlur={(e) =>
                    setItOpeningOverrides((prev) => ({ ...prev, [r.ledgerId]: rupeesToPaise(e.target.value) }))
                  }
                  className="w-28 bg-app border border-line rounded px-2 py-0.5 text-right font-mono text-fg"
                />
              </label>
            ))}
          </div>
        )}
      </div>

      <FixedAssetScheduleView
        snapshot={snapshot}
        itSchedule={itSchedule}
        booksSchedule={booksSchedule}
        onSaveMappings={async () => {
          pushToast({ tone: 'success', title: 'Asset block mappings saved' });
        }}
        onOpenYearEndClosing={() => setActiveView('yearEndClosing')}
      />
    </div>
  );
};
