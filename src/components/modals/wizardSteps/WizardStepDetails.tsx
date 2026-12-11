import React, { useEffect, useState } from 'react';
import { Check, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { INDIAN_STATES } from '../../../types';
import { fetchFeatureDefinitions, type FeatureDefinition } from '../../../services/featureService';
import { isFeatureImplemented } from '../../../config/releaseScope';
import type { WizardData } from './WizardSteps';
import { StepOwnerOrPartners } from './WizardStepsPart2';

interface Props {
  data: WizardData;
  updateData: (patch: Partial<WizardData>) => void;
  showPeople: boolean;
  partnerRecords: boolean;
  showErrors: boolean;
}

export const WizardStepDetails: React.FC<Props> = ({
  data,
  updateData,
  showPeople,
  showErrors
}) => {
  const [features, setFeatures] = useState<FeatureDefinition[]>([]);

  useEffect(() => {
    fetchFeatureDefinitions()
      .then((list) => setFeatures(list.filter((f) => isFeatureImplemented(f.key))))
      .catch(() => {});
  }, []);

  const handleGstinChange = (raw: string) => {
    const clean = raw.toUpperCase().trim();
    const patch: Partial<WizardData> = { gstin: clean };
    if (clean.length >= 2) {
      const st = INDIAN_STATES.find((s) => s.code === clean.substring(0, 2));
      if (st) {
        patch.state = st.name;
        patch.stateCode = st.code;
      }
    }
    if (clean.length >= 12 && !data.pan) {
      patch.pan = clean.substring(2, 12);
    }
    updateData(patch);
  };

  const toggleFeature = (key: string) => {
    const exists = data.selectedFeatures.includes(key);
    updateData({
      selectedFeatures: exists
        ? data.selectedFeatures.filter((k) => k !== key)
        : [...data.selectedFeatures, key]
    });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* GST & State */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">GST Registration</label>
          <select
            value={data.gstScheme}
            onChange={(e) => updateData({ gstScheme: e.target.value as WizardData['gstScheme'], ...(e.target.value === 'UNREGISTERED' ? { gstin: '' } : {}) })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            <option value="REGULAR">Regular GST</option>
            <option value="COMPOSITION">Composition</option>
            <option value="UNREGISTERED">Unregistered (No GSTIN)</option>
          </select>
        </div>

        <div>
          <label className="block text-fg-secondary font-semibold mb-1">
            {data.gstScheme === 'UNREGISTERED' ? 'GSTIN (Not Required)' : 'GSTIN (15 digits, optional)'}
          </label>
          <input
            type="text"
            maxLength={15}
            disabled={data.gstScheme === 'UNREGISTERED'}
            value={data.gstScheme === 'UNREGISTERED' ? '' : data.gstin}
            onChange={(e) => handleGstinChange(e.target.value)}
            placeholder={data.gstScheme === 'UNREGISTERED' ? 'Unregistered' : 'e.g. 27ABCDE1234F1Z5'}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg font-mono uppercase disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-fg-secondary font-semibold mb-1">State</label>
          <select
            value={data.state}
            onChange={(e) => {
              const found = INDIAN_STATES.find((s) => s.name === e.target.value);
              updateData({ state: e.target.value, stateCode: found?.code || data.stateCode });
            }}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>{s.name} ({s.code})</option>
            ))}
          </select>
        </div>
      </div>

      {/* Proprietor or Partners when relevant */}
      {showPeople && (
        <div className="p-3 rounded-xl bg-app border border-line">
          <StepOwnerOrPartners data={data} updateData={updateData} showErrors={showErrors} />
        </div>
      )}

      {/* Feature Modules */}
      {features.length > 0 && (
        <div className="space-y-1.5">
          <div className="font-semibold text-fg-secondary">Modules Enabled for This Company</div>
          <div className="flex flex-wrap gap-1.5">
            {features.map((f) => {
              const on = data.selectedFeatures.includes(f.key);
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => toggleFeature(f.key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition ${
                    on
                      ? 'bg-accent text-accent-fg border-accent font-semibold'
                      : 'bg-app text-fg-muted border-line hover:border-accent'
                  }`}
                >
                  {on && <Check className="w-3 h-3" />}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Starting Data Mode: Empty Books vs Immediate Migration Import */}
      <div className="p-3 rounded-xl bg-app border border-line space-y-2">
        <div className="font-semibold text-fg">Starting Data Option (When Company Opens)</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => updateData({ openImporterAfterCreate: false })}
            className={`p-2.5 rounded-lg border text-left transition ${
              !data.openImporterAfterCreate
                ? 'bg-surface border-accent ring-1 ring-accent'
                : 'bg-surface/60 border-line hover:border-accent'
            }`}
          >
            <div className="font-semibold text-fg">Start Clean Empty Books</div>
            <div className="text-[11px] text-fg-muted mt-0.5">Open straight to Home ready for new entries.</div>
          </button>

          <button
            type="button"
            onClick={() => updateData({ openImporterAfterCreate: true })}
            className={`p-2.5 rounded-lg border text-left transition ${
              data.openImporterAfterCreate
                ? 'bg-surface border-accent ring-1 ring-accent'
                : 'bg-surface/60 border-line hover:border-accent'
            }`}
          >
            <div className="font-semibold text-accent">Create &amp; Import Old Data Now →</div>
            <div className="text-[11px] text-fg-muted mt-0.5">
              Immediately open Importer for Excel (.xlsx/.csv), Zoho, Vyapar, Busy, Live Port 9000, or XML.
            </div>
          </button>
        </div>
      </div>

      {/* Final Confirmation Card */}
      <div className="p-3 rounded-xl bg-surface-subtle border border-line space-y-1">
        <div className="font-semibold text-fg flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-accent" />
          <span>Ready to Create: {data.companyName || 'New Company'}</span>
        </div>
        <div className="text-fg-secondary flex flex-wrap gap-x-3 gap-y-1">
          <span>FY: {data.financialYearStart} to {data.financialYearEnd}</span>
          <span>State: {data.state}</span>
          <span className="inline-flex items-center gap-1 font-medium text-fg">
            {data.enablePassword ? <Lock className="w-3 h-3 text-accent" /> : <Unlock className="w-3 h-3" />}
            {data.enablePassword ? 'Password Protected' : 'Open Access'}
          </span>
        </div>
      </div>
    </div>
  );
};
