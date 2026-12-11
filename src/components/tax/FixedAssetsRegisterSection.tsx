import React, { useState } from 'react';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { formatDualSection, type ResolvedTaxAct } from '../../shared/incomeTaxActMap';
import { taxService } from '../../services/taxService';
import type { TaxDepreciationResult } from '../../../electron/engine/tax/types';
import { Building2, Plus, Inbox } from 'lucide-react';
import { ExportMenu } from '../common/ExportMenu';
import { proposalService } from '../../services/proposalService';
import { useApp } from '../../context/AppContext';
import { NumericTextInput } from '../common/inputs';

interface Props {
  fyId: string;
  actMode: ResolvedTaxAct;
  blocks: TaxDepreciationResult[];
  totalAllowablePaise: number;
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
}

const PRESET_BLOCKS = [
  { name: 'Computers & Software', rate: 40 },
  { name: 'Plant & Machinery', rate: 15 },
  { name: 'Furniture & Fixtures', rate: 10 },
  { name: 'Office Buildings', rate: 10 },
  { name: 'Intangible Assets', rate: 25 }
];

export const FixedAssetsRegisterSection: React.FC<Props> = ({
  fyId,
  actMode,
  blocks,
  totalAllowablePaise,
  onRefresh,
  onStatus
}) => {
  const { ledgers, currentDate, openTab } = useApp();
  const [blockName, setBlockName] = useState('Computers & Software');
  const [ratePct, setRatePct] = useState('40');
  const [openingRupees, setOpeningRupees] = useState('');
  const [addOver180Rupees, setAddOver180Rupees] = useState('0');
  const [addUnder180Rupees, setAddUnder180Rupees] = useState('0');
  const [deletionsRupees, setDeletionsRupees] = useState('0');

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockName.trim()) return;
    await taxService.saveTaxAssetBlock({
      blockName: blockName.trim(),
      depreciationRateBp: Math.round((parseFloat(ratePct || '0') || 0) * 100),
      openingWdvPaise: rupeesToPaise(openingRupees || '0'),
      additionsMoreThan180DaysPaise: rupeesToPaise(addOver180Rupees || '0'),
      additionsLessThan180DaysPaise: rupeesToPaise(addUnder180Rupees || '0'),
      deletionsPaise: rupeesToPaise(deletionsRupees || '0'),
      fyId
    });
    setOpeningRupees('');
    setAddOver180Rupees('0');
    setAddUnder180Rupees('0');
    setDeletionsRupees('0');
    onStatus(`Asset block "${blockName.trim()}" saved cleanly.`);
    await onRefresh();
  };

  const handleProposeDepreciation = async () => {
    if (totalAllowablePaise <= 0) {
      onStatus('No allowable depreciation amount to propose.');
      return;
    }
    const depLed = ledgers.find((l) => /depreciation/i.test(l.name));
    const assetLed = ledgers.find((l) => /fixed asset|machinery|computer|furniture|building/i.test(l.name));
    if (!depLed || !assetLed) {
      onStatus('Create a Depreciation expense ledger and Fixed Asset ledger first.');
      return;
    }
    const res = await proposalService.create([
      {
        sourceType: 'depreciation',
        sourceId: `fy_${fyId}`,
        rowKey: `books_dep_${fyId}`,
        period: fyId,
        proposalType: 'voucherDraft',
        reason: `Year-End Depreciation Journal (${formatPaise(totalAllowablePaise)}) — review & confirm`,
        payload: {
          voucherType: 'Journal',
          date: currentDate || '2026-03-31',
          narration: `Being year-end depreciation provided for FY ${fyId}`,
          entries: [
            { ledgerId: depLed.id, ledgerName: depLed.name, type: 'Dr', amountPaise: totalAllowablePaise },
            { ledgerId: assetLed.id, ledgerName: assetLed.name, type: 'Cr', amountPaise: totalAllowablePaise }
          ]
        }
      }
    ]);
    onStatus(
      res.createdCount > 0
        ? 'Depreciation Journal sent to Proposed Entries Inbox.'
        : 'Depreciation proposal for this FY is already in Proposed Entries Inbox.'
    );
    openTab?.('proposedEntries', 'Proposed Entries');
  };

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleSaveBlock} className="bg-surface border border-line rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
          <div className="flex items-center gap-2 font-bold font-mono text-accent uppercase">
            <Building2 className="w-4 h-4" />
            <span>Fixed Assets Block Depreciation Register ({formatDualSection('32', actMode)})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-fg-muted font-mono">
              Income-Tax WDV Depreciation: <strong className="text-success">{formatPaise(totalAllowablePaise)}</strong>
            </span>
            <button
              type="button"
              onClick={() => void handleProposeDepreciation()}
              className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1"
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>Year-End Entry</span>
            </button>
            <ExportMenu
              reportName="Fixed_Assets_Depreciation"
              columns={[
                { key: 'blockName', label: 'Asset Block' },
                { key: 'openingWdvPaise', label: 'Opening WDV', type: 'money' },
                { key: 'depreciationPaise', label: 'Depreciation', type: 'money' },
                { key: 'closingWdvPaise', label: 'Closing WDV', type: 'money' }
              ]}
              rows={blocks as any[]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Asset Block *</label>
            <select
              aria-label="Asset block name"
              value={blockName}
              onChange={(e) => {
                const chosen = PRESET_BLOCKS.find((p) => p.name === e.target.value);
                setBlockName(e.target.value);
                if (chosen) setRatePct(String(chosen.rate));
              }}
              className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg"
            >
              {PRESET_BLOCKS.map((p) => (
                <option key={p.name} value={p.name}>{p.name} ({p.rate}%)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">IT Rate (%)</label>
            <NumericTextInput maxDecimals={2} aria-label="Asset rate percent" value={ratePct} onChange={(e) => setRatePct(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Opening WDV (₹) *</label>
            <NumericTextInput maxDecimals={2} required aria-label="Opening WDV rupees" value={openingRupees} onChange={(e) => setOpeningRupees(e.target.value)} placeholder="100000" className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Add (&ge;180d Full) ₹</label>
            <NumericTextInput maxDecimals={2} aria-label="Additions 180+ days" value={addOver180Rupees} onChange={(e) => setAddOver180Rupees(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Add (&lt;180d Half) ₹</label>
            <NumericTextInput maxDecimals={2} aria-label="Additions under 180 days" value={addUnder180Rupees} onChange={(e) => setAddUnder180Rupees(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Deletions / Sold ₹</label>
            <NumericTextInput maxDecimals={2} aria-label="Asset deletions rupees" value={deletionsRupees} onChange={(e) => setDeletionsRupees(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" />
            <span>Save Asset Block</span>
          </button>
        </div>
      </form>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5">Asset Block</th>
              <th className="p-2.5 text-center">IT Rate</th>
              <th className="p-2.5 text-right">Opening WDV</th>
              <th className="p-2.5 text-right">Additions</th>
              <th className="p-2.5 text-right">Deletions</th>
              <th className="p-2.5 text-right">Allowable Dep</th>
              <th className="p-2.5 text-right">Closing WDV</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {blocks.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-fg-muted">No fixed-asset blocks entered for {fyId} yet. Add one above to compute statutory WDV depreciation.</td></tr>
            ) : (
              blocks.map((b) => (
                <tr key={b.blockName}>
                  <td className="p-2.5 font-semibold text-fg">{b.blockName}</td>
                  <td className="p-2.5 text-center font-mono text-accent">{((b.rateBp || 0) / 100).toFixed(1)}%</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(b.openingWdvPaise)}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(b.additionsFullPaise + b.additionsHalfPaise)}</td>
                  <td className="p-2.5 text-right font-num text-fg-muted">{formatPaise(b.deletionsPaise)}</td>
                  <td className="p-2.5 text-right font-num font-bold text-danger">{formatPaise(b.allowableDepreciationPaise)}</td>
                  <td className="p-2.5 text-right font-num font-bold text-success">{formatPaise(b.closingWdvPaise)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
