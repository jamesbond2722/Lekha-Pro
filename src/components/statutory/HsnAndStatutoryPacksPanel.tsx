import React, { useState } from 'react';
import { PackageCheck, Search } from 'lucide-react';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StatutoryUpdatesContainer } from './StatutoryUpdatesContainer';

export interface HsnAndStatutoryPacksPanelProps {
  legacyHsnRatesSlot: React.ReactNode;
}

/**
 * Phase 2 Polish (IWANTY~1.PNG):
 * Places the One-File Signed `.lekhapack` Updater directly inside
 * GST Returns -> HSN & Statutory Packs alongside the Offline HSN/SAC & TDS directory.
 */
export const HsnAndStatutoryPacksPanel: React.FC<HsnAndStatutoryPacksPanelProps> = ({
  legacyHsnRatesSlot,
}) => {
  const [mode, setMode] = useState<'lekhapack' | 'hsn_directory'>('lekhapack');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line rounded-xl px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-lg bg-accent-soft text-accent">
            {mode === 'lekhapack' ? <PackageCheck className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-fg">Statutory Packs &amp; Rate Directory</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-warning/15 text-warning border border-warning/30">
                CBIC Reference Dictionary (as on Dec 2026) — verify rate before filing
              </span>
            </div>
            <p className="text-xs text-fg-muted">
              Centralized HSN/SAC dictionary &amp; signed one-file .lekhapack updates (shared across Settings, Stock Items &amp; Vouchers)
            </p>
          </div>
        </div>
        <SegmentedControl
          ariaLabel="Statutory pack mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'lekhapack', label: 'One-File Update (.lekhapack)' },
            { value: 'hsn_directory', label: 'HSN / SAC & TDS Directory' },
          ]}
        />
      </div>

      {mode === 'lekhapack' ? <StatutoryUpdatesContainer /> : legacyHsnRatesSlot}
    </div>
  );
};
