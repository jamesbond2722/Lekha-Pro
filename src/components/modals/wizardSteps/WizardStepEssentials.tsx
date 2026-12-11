import React, { useEffect, useMemo, useState } from 'react';
import type { WizardData } from './WizardSteps';
import { isEntityCreatable, type GroupedEntities } from '../../../shared/entityReadiness';
import { fetchIndustryManifests, type IndustryManifest } from '../../../services/featureService';
import { isFeatureImplemented } from '../../../config/releaseScope';
import { WizardStepFolderAndLock } from './WizardStepFolderAndLock';

interface Props {
  data: WizardData;
  updateData: (patch: Partial<WizardData>) => void;
  grouped: GroupedEntities[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  showErrors: boolean;
  onSwitchToImport?: () => void;
}

export const WizardStepEssentials: React.FC<Props> = ({
  data,
  updateData,
  grouped,
  loading,
  error,
  onRetry,
  showErrors,
  onSwitchToImport
}) => {
  const [manifests, setManifests] = useState<Record<string, IndustryManifest> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchIndustryManifests()
      .then((m) => {
        if (!cancelled) setManifests(m);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const creatableEntities = useMemo(() => {
    const flat: Array<{ id: string; label: string }> = [];
    for (const bucket of grouped) {
      for (const entry of bucket.entries) {
        if (isEntityCreatable(entry)) flat.push({ id: entry.id, label: entry.label });
      }
    }
    return flat;
  }, [grouped]);

  const industries = useMemo(() => {
    if (!manifests) return [];
    return Object.values(manifests)
      .filter((m) => m && (m.key === 'custom' || (Array.isArray(m.entity) && m.entity.includes(data.entityType as any))))
      .sort((a, b) => (a.key === 'custom' ? 1 : b.key === 'custom' ? -1 : a.label.localeCompare(b.label)));
  }, [manifests, data.entityType]);

  useEffect(() => {
    if (industries.length === 0) return;
    if (industries.some((m) => m.key === data.industryKey)) return;
    const first = industries[0];
    updateData({
      industryKey: first.key,
      accountingBasis: first.defaults.accounting_basis,
      selectedFeatures: first.features.filter(isFeatureImplemented)
    });
  }, [industries, data.industryKey]);

  const nameErr = showErrors && !data.companyName.trim();

  return (
    <div className="space-y-4 text-xs">
      {onSwitchToImport && (
        <div className="p-2.5 rounded-xl bg-accent-soft border border-line flex flex-wrap items-center justify-between gap-2">
          <span className="text-fg-secondary font-medium">
            Switching from another accounting software?
          </span>
          <button
            type="button"
            onClick={onSwitchToImport}
            className="text-accent font-semibold hover:underline"
          >
            Import Excel, Live Port 9000, or XML Backup →
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="wizard-company-name" className="block text-fg-secondary font-semibold mb-1">
            Company Legal Name *
          </label>
          <input
            id="wizard-company-name"
            type="text"
            autoFocus
            value={data.companyName}
            onChange={(e) => updateData({ companyName: e.target.value })}
            placeholder="e.g. Apex Traders"
            aria-invalid={nameErr}
            className={`w-full bg-app border rounded-lg px-3 py-2 text-fg ${nameErr ? 'border-danger' : 'border-line'}`}
          />
          {nameErr && <p role="alert" className="text-danger mt-1">Type the company name.</p>}
        </div>

        <div>
          <label htmlFor="wizard-trade-name" className="block text-fg-secondary font-semibold mb-1">
            Trade / Brand Name (optional)
          </label>
          <input
            id="wizard-trade-name"
            type="text"
            value={data.tradeName}
            onChange={(e) => updateData({ tradeName: e.target.value })}
            placeholder="e.g. Apex Mart"
            className="w-full bg-app border border-line rounded-lg px-3 py-2 text-fg"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="wizard-entity-type" className="block text-fg-secondary font-semibold mb-1">
            Organisation Type
          </label>
          {error ? (
            <button type="button" onClick={onRetry} className="text-danger underline">Retry loading types</button>
          ) : (
            <select
              id="wizard-entity-type"
              disabled={loading || creatableEntities.length === 0}
              value={data.entityType}
              onChange={(e) => updateData({ entityType: e.target.value as WizardData['entityType'] })}
              className="w-full bg-app border border-line rounded-lg px-3 py-2 text-fg"
            >
              {creatableEntities.length === 0 ? (
                <option value={data.entityType}>Loading types…</option>
              ) : (
                creatableEntities.map((e) => (
                  <option key={e.id} value={e.id}>{e.label}</option>
                ))
              )}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="wizard-industry-pack" className="block text-fg-secondary font-semibold mb-1">
            Business / Industry Pack
          </label>
          <select
            id="wizard-industry-pack"
            value={data.industryKey}
            onChange={(e) => {
              const chosen = manifests?.[e.target.value];
              updateData({
                industryKey: e.target.value,
                accountingBasis: chosen?.defaults.accounting_basis || 'accrual',
                selectedFeatures: chosen ? chosen.features.filter(isFeatureImplemented) : data.selectedFeatures
              });
            }}
            className="w-full bg-app border border-line rounded-lg px-3 py-2 text-fg"
          >
            {industries.length === 0 ? (
              <option value={data.industryKey}>Standard Business Accounts</option>
            ) : (
              industries.map((ind) => (
                <option key={ind.key} value={ind.key}>{ind.label}</option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">Financial Year Start</label>
          <input
            type="date"
            value={data.financialYearStart}
            onChange={(e) => updateData({ financialYearStart: e.target.value })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          />
        </div>
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">Financial Year End</label>
          <input
            type="date"
            value={data.financialYearEnd}
            onChange={(e) => updateData({ financialYearEnd: e.target.value })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          />
        </div>
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">Books Beginning From</label>
          <input
            type="date"
            value={data.booksBeginningFrom}
            onChange={(e) => updateData({ booksBeginningFrom: e.target.value })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          />
        </div>
      </div>

      <WizardStepFolderAndLock data={data} updateData={updateData} />
    </div>
  );
};
