import React from 'react';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';

export const CompanyTaxFields: React.FC = () => {
  const { pluginSettings, updatePluginSettings } = useApp();
  const { tr } = useTranslation();

  return (
    <div className="bg-surface border border-line rounded-xl p-4 space-y-3 shadow-sm text-xs">
      <h3 className="font-bold text-fg text-sm border-b border-line pb-2">
        {tr('Company Tax & TDS / TCS Profile')}
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">{tr('GST Status')}</label>
          <select
            aria-label="Company GST Status"
            value={pluginSettings?.gstStatus || 'unregistered'}
            onChange={(e) => void updatePluginSettings({ gstStatus: e.target.value as any })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            <option value="regular">{tr('Registered (Regular)')}</option>
            <option value="composition">{tr('Registered (Composition)')}</option>
            <option value="unregistered">{tr('Unregistered (No GSTIN)')}</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">{tr('Prior-FY Turnover')}</label>
          <select
            aria-label="Company Turnover Band"
            value={pluginSettings?.turnoverBand || 'below_1cr'}
            onChange={(e) => void updatePluginSettings({ turnoverBand: e.target.value as any })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            <option value="below_1cr">{tr('Up to ₹1 Crore')}</option>
            <option value="1cr_to_10cr">{tr('₹1 Crore – ₹10 Crore')}</option>
            <option value="above_10cr">{tr('Above ₹10 Crore (194Q Applies)')}</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">{tr('Audited u/s 44AB Last Year?')}</label>
          <select
            aria-label="Company Tax Audit Previous Year"
            value={pluginSettings?.taxAuditPrevYear ? 'yes' : 'no'}
            onChange={(e) => void updatePluginSettings({ taxAuditPrevYear: e.target.value === 'yes' })}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            <option value="no">{tr('No')}</option>
            <option value="yes">{tr('Yes')}</option>
          </select>
        </div>
      </div>
      <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
        <input
          type="checkbox"
          checked={pluginSettings?.warnTdsBeforeSave !== false}
          onChange={(e) => void updatePluginSettings({ warnTdsBeforeSave: e.target.checked })}
        />
        <span className="text-fg-secondary font-medium">
          {tr('Warn before saving when TDS / TCS applies and is not deducted/collected')}
        </span>
      </label>
    </div>
  );
};
