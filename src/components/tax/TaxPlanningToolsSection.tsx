import React, { useState } from 'react';
import { Building2, Calculator, Scale } from 'lucide-react';
import type { ResolvedTaxAct, TaxActPreference } from '../../shared/incomeTaxActMap';
import type { SectionMapRecord } from '../../services/taxService';
import type { TaxDepreciationResult } from '../../../electron/engine/tax/types';
import { AdvanceTaxSection, type DepreciationBlockRow } from './AdvanceTaxSection';
import { FixedAssetsRegisterSection } from './FixedAssetsRegisterSection';
import { SectionMapFinderSection } from './SectionMapFinderSection';
import { useTranslation } from '../../i18n/LanguageContext';

export type PlanningToolTab = 'advanceTax' | 'fixedAssets' | 'sectionMap';

interface TaxPlanningToolsSectionProps {
  estimatedProfitPaise: number;
  advDepRows: DepreciationBlockRow[];
  fyStartYear?: number;
  fyId: string;
  fyLabel: string;
  resolvedActMode: ResolvedTaxAct;
  actPreference: TaxActPreference;
  onChangeActPreference: (pref: TaxActPreference) => void;
  assetBlocks: TaxDepreciationResult[];
  totalDepPaise: number;
  sectionMap: SectionMapRecord[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
}

export const TaxPlanningToolsSection: React.FC<TaxPlanningToolsSectionProps> = ({
  estimatedProfitPaise,
  advDepRows,
  fyStartYear,
  fyId,
  fyLabel,
  resolvedActMode,
  actPreference,
  onChangeActPreference,
  assetBlocks,
  totalDepPaise,
  sectionMap,
  onRefresh,
  onStatus
}) => {
  const { tr } = useTranslation();
  const [tool, setTool] = useState<PlanningToolTab>('advanceTax');

  const toolButtons: Array<{ id: PlanningToolTab; label: string; icon: React.ElementType }> = [
    { id: 'advanceTax', label: tr('Advance Tax Estimator, Slabs & 44AD'), icon: Calculator },
    { id: 'fixedAssets', label: tr('Fixed Assets Depreciation'), icon: Building2 },
    { id: 'sectionMap', label: tr('1961 ↔ 2025 Section Finder'), icon: Scale }
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-2.5 rounded-xl border border-line">
        <div className="flex flex-wrap gap-1 text-xs">
          {toolButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={tool === btn.id}
                onClick={() => setTool(btn.id)}
                className={`px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 transition ${
                  tool === btn.id
                    ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                    : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 text-[11px] bg-surface-subtle px-2 py-1 rounded-lg border border-line">
          <span className="text-fg-muted mr-1">{tr('Act Refs:')}</span>
          {([
            { id: 'auto', label: 'Auto (FY)' },
            { id: 'both', label: 'Both Acts' },
            { id: '2025', label: '2025 Act' },
            { id: '1961', label: '1961 Act' }
          ] as { id: TaxActPreference; label: string }[]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeActPreference(opt.id)}
              className={`px-2 py-0.5 rounded border transition ${
                actPreference === opt.id
                  ? 'bg-accent text-accent-fg border-accent font-semibold shadow-sm'
                  : 'bg-surface text-fg-secondary border-line hover:text-fg'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {tool === 'advanceTax' && (
        <AdvanceTaxSection
          estimatedProfitPaise={estimatedProfitPaise}
          depreciationBlocks={advDepRows}
          fyStartYear={fyStartYear}
          fyId={fyId}
          actMode={resolvedActMode}
        />
      )}

      {tool === 'fixedAssets' && (
        <FixedAssetsRegisterSection
          fyId={fyId}
          actMode={resolvedActMode}
          blocks={assetBlocks}
          totalAllowablePaise={totalDepPaise}
          onRefresh={onRefresh}
          onStatus={onStatus}
        />
      )}

      {tool === 'sectionMap' && (
        <SectionMapFinderSection mappings={sectionMap} activeFyLabel={fyLabel} />
      )}
    </div>
  );
};
