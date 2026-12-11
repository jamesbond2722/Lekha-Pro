import React, { useState } from 'react';
import { CheckCircle2, Settings } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { runDbQuery } from '../../services/dbBridge';
import { rupeesToPaise } from '../../utils/formatters';
import {
  resolveApplicability,
  type EinvoiceExemptCategory,
  type GstCompanyProfileInput,
  type GstFilingFrequency,
  type GstRegistrationType,
} from '../../shared/gstApplicability';

interface GstSetupWizardModalProps {
  isOpen: boolean;
  initialProfile: GstCompanyProfileInput;
  legalName: string;
  onClose: () => void;
  onSaved: () => void;
}

export const GstSetupWizardModal: React.FC<GstSetupWizardModalProps> = ({
  isOpen, initialProfile, legalName, onClose, onSaved,
}) => {
  const [gstin, setGstin] = useState(initialProfile.gstin || '');
  const [regType, setRegType] = useState<GstRegistrationType>(initialProfile.registrationType || 'regular');
  const [freq, setFreq] = useState<GstFilingFrequency>(initialProfile.filingFrequency || 'monthly');
  const [hasExports, setHasExports] = useState(Boolean(initialProfile.hasExports || initialProfile.hasSezSupplies));
  const [dealsExempt, setDealsExempt] = useState(Boolean(initialProfile.dealsInExemptOrNil));
  const [exemptCategory, setExemptCategory] = useState<EinvoiceExemptCategory>(initialProfile.exemptCategory || 'none');
  const [eInvoiceOverride, setEInvoiceOverride] = useState<boolean | null>(initialProfile.eInvoiceOverride ?? null);
  const [turnoverRupees, setTurnoverRupees] = useState(
    initialProfile.aggregateTurnoverPaise ? String(initialProfile.aggregateTurnoverPaise / 100) : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const cleanGstin = gstin.trim().toUpperCase();
  const preview = resolveApplicability(
    {
      gstin: cleanGstin,
      registrationType: cleanGstin ? regType : 'unregistered',
      filingFrequency: freq,
      aggregateTurnoverPaise: rupeesToPaise(turnoverRupees),
      hasExports,
      hasSezSupplies: hasExports,
      dealsInExemptOrNil: dealsExempt,
      exemptCategory,
      eInvoiceOverride,
    },
    {
      hasExemptOrNilSales: dealsExempt,
      hasCapitalGoodsPurchases: false,
      hasUnpaidPurchasesOverWindow: false,
      hasRcmPurchases: false,
      hasExportOrSezParties: hasExports,
    },
    '2026-12-10'
  );

  const activeLabels = Object.entries(preview.features)
    .filter(([, v]) => v.applicable)
    .map(([k]) => k);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await runDbQuery('gst:saveApplicabilityProfile', {
        gstin: cleanGstin,
        legalName: legalName || 'Company',
        stateCode: cleanGstin.length >= 2 ? cleanGstin.slice(0, 2) : '29',
        registrationType: cleanGstin ? regType : 'unregistered',
        filingFrequency: freq,
        aggregateTurnoverPaise: rupeesToPaise(turnoverRupees),
        hasExports,
        hasSezSupplies: hasExports,
        dealsInExemptOrNil: dealsExempt,
        exemptCategory,
        eInvoiceOverride,
      });
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell isOpen={isOpen} onDismiss={onClose} ariaLabel="GST Setup Wizard" maxWidthClass="max-w-xl">
      <div className="p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <div className="flex items-center gap-1.5 font-bold text-sm text-fg">
            <Settings className="w-4 h-4 text-accent" />
            <span>GST Setup (5 Quick Questions)</span>
          </div>
          <button type="button" onClick={onClose} className="px-2 py-0.5 rounded border border-line bg-surface">
            Esc
          </button>
        </div>

        <div className="space-y-2.5">
          <label className="block">
            <span className="font-semibold text-fg">1. Company 15-digit GSTIN (leave blank if Unregistered)</span>
            <input
              type="text"
              maxLength={15}
              value={gstin}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setGstin(v);
                if (v.length >= 2 && regType === 'unregistered') setRegType('regular');
              }}
              placeholder="e.g. 29ABCDE1234F1ZW"
              className="mt-1 w-full rounded border border-line bg-app px-2.5 py-1.5 font-mono"
            />
          </label>

          {cleanGstin.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-semibold text-fg">2. Registration Type</span>
                  <select
                    value={regType}
                    onChange={(e) => setRegType(e.target.value as GstRegistrationType)}
                    className="mt-1 w-full rounded border border-line bg-app px-2 py-1.5"
                  >
                    <option value="regular">Regular Taxpayer</option>
                    <option value="composition">Composition Scheme</option>
                    <option value="sez_unit">SEZ Unit / Developer</option>
                    <option value="casual">Casual Taxable Person</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-fg">3. Return Filing Frequency</span>
                  <select
                    value={freq}
                    onChange={(e) => setFreq(e.target.value as GstFilingFrequency)}
                    className="mt-1 w-full rounded border border-line bg-app px-2 py-1.5"
                  >
                    <option value="monthly">Monthly (GSTR-1 &amp; 3B)</option>
                    <option value="quarterly_qrmp">Quarterly (QRMP Scheme)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 p-2 rounded border border-line bg-app cursor-pointer">
                  <input type="checkbox" checked={hasExports} onChange={(e) => setHasExports(e.target.checked)} />
                  <span>4. Do you export or supply to SEZ?</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded border border-line bg-app cursor-pointer">
                  <input type="checkbox" checked={dealsExempt} onChange={(e) => setDealsExempt(e.target.checked)} />
                  <span>Deal in Exempt / Nil-rated items?</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-semibold text-fg">e-Invoice Exempt Entity Class</span>
                  <select
                    value={exemptCategory}
                    onChange={(e) => setExemptCategory(e.target.value as EinvoiceExemptCategory)}
                    className="mt-1 w-full rounded border border-line bg-app px-2 py-1.5"
                  >
                    <option value="none">None (Standard Threshold Rules)</option>
                    <option value="sez_unit">SEZ Unit (Exempt; Developers not exempt)</option>
                    <option value="bank_nbfc_insurer">Bank / NBFC / Financial Inst. / Insurer</option>
                    <option value="gta">Goods Transport Agency (GTA)</option>
                    <option value="passenger_transport">Passenger Transport Service</option>
                    <option value="multiplex_cinema">Multiplex Cinema Exhibition</option>
                    <option value="govt_local_authority">Government Dept / Local Authority</option>
                    <option value="oidar_rule14">OIDAR Registered under Rule 14</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-fg">e-Invoice Applicability Override</span>
                  <select
                    value={eInvoiceOverride === null ? 'auto' : eInvoiceOverride ? 'on' : 'off'}
                    onChange={(e) =>
                      setEInvoiceOverride(e.target.value === 'auto' ? null : e.target.value === 'on')
                    }
                    className="mt-1 w-full rounded border border-line bg-app px-2 py-1.5"
                  >
                    <option value="auto">Auto (By Turnover &amp; Rules Table)</option>
                    <option value="on">Force Enable (Voluntary / Crossed in Past FY)</option>
                    <option value="off">Force Disable</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-fg">5. Aggregate Annual Turnover Last Year (in Rupees)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={turnoverRupees}
                  onChange={(e) => setTurnoverRupees(e.target.value)}
                  placeholder="e.g. 45000000"
                  className="mt-1 w-full rounded border border-line bg-app px-2.5 py-1.5 tabular-nums"
                />
              </label>
            </>
          )}
        </div>

        <div className="p-2.5 rounded bg-app border border-line space-y-1">
          <div className="font-semibold text-fg flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-success" />
            <span>Enabled GST Screens ({activeLabels.length}):</span>
          </div>
          <div className="text-fg-muted">{activeLabels.join(', ')}</div>
        </div>

        {error && <div className="p-2 rounded bg-danger/10 text-danger">{error}</div>}

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-line bg-surface">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-3.5 py-1.5 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save GST Profile'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
