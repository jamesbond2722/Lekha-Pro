import React, { useEffect, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { gstService } from '../../services/gstService';
import { getLekhaDb } from '../../services/storage';
import { GstMastersSection } from '../gst/GstMastersSection';
import { EinvoiceRulesSection } from '../gst/EinvoiceRulesSection';
import { EinvoiceMissingDetailsCard } from '../gst/EinvoiceMissingDetailsCard';
import { useGstApplicability } from '../gst/useGstApplicability';
import { CompanyTaxFields } from './CompanyTaxFields';
import { useTranslation } from '../../i18n/LanguageContext';
import type { CompanyGstRegistration, GstRateRecord } from '../../../electron/engine/gst/types';

export const SettingsTaxGstPanel: React.FC = () => {
  const { activeCompany, currentDate, pluginSettings, updatePluginSettings } = useApp();
  const { tr } = useTranslation();
  const gstApp = useGstApplicability(activeCompany?.gstin, currentDate);

  const [companyTan, setCompanyTan] = useState(() => (pluginSettings?.tanNumber || '').toUpperCase());
  const [tanSaved, setTanSaved] = useState(false);
  const [registrations, setRegistrations] = useState<CompanyGstRegistration[]>([]);
  const [rates, setRates] = useState<GstRateRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    const prefTan = pluginSettings?.tanNumber || '';
    if (prefTan) {
      setCompanyTan(prefTan.toUpperCase());
    } else {
      const db = getLekhaDb();
      if (typeof db?.getAppSettings === 'function') {
        db.getAppSettings()
          .then((res: any) => {
            if (active && res?.data?.company_tan) {
              setCompanyTan(String(res.data.company_tan).toUpperCase());
            }
          })
          .catch(() => {});
      }
    }

    Promise.allSettled([gstService.getCompanyRegistrations(), gstService.listGstRates()])
      .then(([regRes, rateRes]) => {
        if (!active) return;
        if (regRes.status === 'fulfilled' && Array.isArray(regRes.value)) setRegistrations(regRes.value);
        if (rateRes.status === 'fulfilled' && Array.isArray(rateRes.value)) setRates(rateRes.value);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [nonce]);

  const handleSaveTan = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = companyTan.trim().toUpperCase();
    setCompanyTan(clean);
    await updatePluginSettings({ tanNumber: clean || undefined });
    setTanSaved(true);
    setTimeout(() => setTanSaved(false), 2500);
  };

  return (
    <div className="max-w-4xl space-y-5">
      <CompanyTaxFields />
      {/* Company TAN Registration for TDS Returns & Form 16A */}
      <form onSubmit={handleSaveTan} className="bg-surface border border-line rounded-xl p-4 space-y-3 shadow-sm text-xs">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <ReceiptText className="w-4 h-4 text-accent" />
          <div>
            <h3 className="font-bold text-fg text-sm">{tr('Company TAN Number (For TDS Returns & Form 16A)')}</h3>
            <p className="text-[11px] text-fg-muted">
              {tr('Printed automatically on vendor Form 16A certificates and quarterly Form 26Q return files.')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Company TAN"
            maxLength={10}
            value={companyTan}
            onChange={(e) => setCompanyTan(e.target.value.toUpperCase())}
            placeholder="e.g. BLRA12345B"
            className="bg-app border border-line rounded-lg px-3 py-1.5 font-mono text-fg w-48 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg font-semibold hover:opacity-95 transition"
          >
            {tr('Save TAN')}
          </button>
          {tanSaved && <span className="text-success font-semibold">{tr('Saved cleanly!')}</span>}
        </div>
      </form>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-[var(--danger-soft)] border border-danger/40 text-danger text-xs">
          {errorMsg}
        </div>
      )}

      <EinvoiceRulesSection
        thresholds={gstApp.thresholds}
        exemptCategory={gstApp.profile.exemptCategory}
        eInvoiceOverride={gstApp.profile.eInvoiceOverride}
        onRefresh={() => { gstApp.refresh(); setNonce((n) => n + 1); }}
        onError={(msg) => setErrorMsg(msg)}
      />

      <EinvoiceMissingDetailsCard />

      <GstMastersSection
        registrations={registrations}
        rates={rates}
        defaultDate={currentDate}
        defaultLegalName={activeCompany?.name || ''}
        onRefresh={() => setNonce((n) => n + 1)}
        onError={(msg) => setErrorMsg(msg)}
      />
    </div>
  );
};
