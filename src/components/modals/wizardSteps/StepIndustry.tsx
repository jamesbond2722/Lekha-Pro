import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Check, AlertCircle } from 'lucide-react';
import { WizardData } from './WizardSteps';
import {
  fetchFeatureDefinitions,
  fetchIndustryManifests,
  type FeatureDefinition,
  type IndustryManifest
} from '../../../services/featureService';
import { isFeatureImplemented } from '../../../config/releaseScope';

interface Props {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
}

/**
 * Step 2: only the industries that belong to the chosen organisation type are
 * offered. A module that is not built yet is shown greyed and is never switched
 * on by choosing the industry.
 */
export const StepIndustry: React.FC<Props> = ({ data, updateData }) => {
  const [manifests, setManifests] = useState<Record<string, IndustryManifest> | null>(null);
  const [definitions, setDefinitions] = useState<FeatureDefinition[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchIndustryManifests(), fetchFeatureDefinitions()])
      .then(([industry, features]) => {
        if (cancelled) return;
        setManifests(industry);
        setDefinitions(features);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'The industry packs could not be read.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const available = useMemo(() => {
    if (!manifests) return [];
    return Object.values(manifests)
      .filter((m) => m.key === 'custom' || m.entity.includes(data.entityType as any))
      .sort((a, b) => (a.key === 'custom' ? 1 : b.key === 'custom' ? -1 : a.label.localeCompare(b.label)));
  }, [manifests, data.entityType]);

  // Choosing a type can invalidate the industry that was picked before it.
  useEffect(() => {
    if (available.length === 0) return;
    if (available.some((m) => m.key === data.industryKey)) return;
    const next = available[0];
    updateData({
      industryKey: next.key,
      accountingBasis: next.defaults.accounting_basis,
      selectedFeatures: next.features.filter(isFeatureImplemented)
    });
  }, [available, data.industryKey]);

  const labelFor = (key: string) => {
    const def = definitions.find((d) => d.key === key);
    return def?.label || key.replace(/_/g, ' ');
  };

  const select = (m: IndustryManifest) => {
    updateData({
      industryKey: m.key,
      accountingBasis: m.defaults.accounting_basis,
      selectedFeatures: m.features.filter(isFeatureImplemented)
    });
  };

  if (error) {
    return (
      <div className="border border-danger text-danger rounded p-3 text-xs flex items-start space-x-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!manifests) {
    return <div className="text-xs text-fg-muted">Reading the industry packs…</div>;
  }

  if (available.length === 0) {
    return (
      <div className="text-xs text-fg-muted border border-line rounded p-3">
        No industry pack is written for this organisation type yet. The Custom pack can be used
        once the chart of accounts is ready.
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <p className="text-fg-muted">
        These packs fit the organisation type you chose. A greyed module is not built yet and is
        never switched on by choosing a pack.
      </p>

      <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
        {available.map((m) => {
          const selected = data.industryKey === m.key;
          const built = m.features.filter(isFeatureImplemented);
          const notBuilt = m.features.filter((key) => !isFeatureImplemented(key));
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => select(m)}
              className={`p-3 text-left rounded-lg border transition ${
                selected
                  ? 'border-accent bg-surface text-fg'
                  : 'border-line bg-app text-fg hover:border-accent'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="font-bold flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-accent" />
                  {m.label}
                </span>
                {selected && <Check className="w-3.5 h-3.5 text-success shrink-0" />}
              </div>
              <div className="text-fg-muted">
                {built.length} module{built.length === 1 ? '' : 's'} built ·{' '}
                {m.voucherTypes.length} voucher types
              </div>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {built.map((key) => (
                  <span key={key} className="border border-success text-success rounded px-1.5 py-0.5">
                    {labelFor(key)}
                  </span>
                ))}
                {notBuilt.map((key) => (
                  <span key={key} className="border border-line text-fg-muted rounded px-1.5 py-0.5">
                    {labelFor(key)} — coming soon
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      <div className="bg-app border border-line rounded-lg p-3 space-y-2">
        <span className="text-fg-secondary font-semibold">Books are kept on</span>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { value: 'accrual', label: 'Accrual' },
              { value: 'cash', label: 'Cash' },
              { value: 'mixed', label: 'Mixed' }
            ] as const
          ).map((basis) => (
            <button
              key={basis.value}
              type="button"
              onClick={() => updateData({ accountingBasis: basis.value })}
              className={`py-1.5 px-2 rounded text-xs font-bold border transition ${
                data.accountingBasis === basis.value
                  ? 'border-accent bg-surface text-fg'
                  : 'border-line text-fg-muted hover:text-fg'
              }`}
            >
              {basis.label} basis
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
