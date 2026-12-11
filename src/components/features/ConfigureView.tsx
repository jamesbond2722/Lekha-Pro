import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_PLUGIN_SETTINGS } from '../../config/defaults';
import { ArrowLeft, Check, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { ConfigurePrintingSection, ConfigureToggleRow } from './ConfigurePrintingSection';
import { OptionRow } from '../reports/ReportF12OptionRow';
import type { PluginSettings } from '../../types';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import { useTranslation } from '../../i18n/LanguageContext';
import { INDUSTRY_RECOMMENDATIONS } from '../../shared/industryRecommendations';

export const ConfigureView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { tr } = useTranslation();
  const {
    pluginSettings,
    updatePluginSettings,
    isVisualMode,
    setIsVisualMode,
    setActiveView
  } = useApp();

  const [savedToast, setSavedToast] = useState<string | null>(null);
  const configBodyRef = useRef<HTMLDivElement>(null);
  const { handleKeyDown } = useConfigKeyNavigation({
    containerRef: configBodyRef,
    enabled: true,
    onConfirm: () => setActiveView('dashboard'),
    autoFocusFirst: true
  });

  const notify = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2200);
  };

  const toggleSetting = async (key: keyof PluginSettings, label: string) => {
    const current = Boolean(pluginSettings[key]);
    await updatePluginSettings({ [key]: !current });
    notify(`${label} ${!current ? 'enabled' : 'disabled'}`);
  };

  const handleUpdate = async (patch: Partial<PluginSettings>, toast: string) => {
    await updatePluginSettings(patch);
    notify(toast);
  };

  const resetDefaults = async () => {
    await updatePluginSettings({ ...DEFAULT_PLUGIN_SETTINGS });
    setIsVisualMode(DEFAULT_PLUGIN_SETTINGS.defaultVisualMode);
    notify('Configuration reset to defaults');
  };

  const homeMode: 'gateway' | 'dashboard' = pluginSettings.homeLayoutMode || 'gateway';
  const entryMode: 'simple' | 'classic' = isVisualMode ? 'simple' : 'classic';
  const drCrMode: 'DrCr' | 'ByTo' = pluginSettings.drCrLabelMode || 'DrCr';

  return (
    <div ref={configBodyRef} onKeyDown={handleKeyDown} className="flex-1 flex flex-col bg-app text-fg overflow-hidden font-sans">
      {!embedded ? (
        <div className="bg-app border-b border-line px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="p-1.5 rounded hover:bg-surface text-fg-muted hover:text-fg"
              title="Back to Home (Esc)"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <SlidersHorizontal className="w-5 h-5 text-accent" />
            <div>
              <h1 className="text-sm font-bold uppercase tracking-wider font-mono text-fg">
                {tr('Configure (F12)')}
              </h1>
              <p className="text-xs text-fg-muted">
                {tr('↑↓ Move · ← → or Space Change / Toggle · Y / N Yes or No · Enter Next')}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {savedToast && (
              <div role="status" className="flex items-center gap-1.5 px-3 py-1 rounded bg-surface text-success border border-success text-xs font-mono">
                <Check className="w-3.5 h-3.5" />
                <span>{savedToast}</span>
              </div>
            )}
            <button
              type="button"
              data-config-action="true"
              onClick={() => void resetDefaults()}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-surface hover:bg-app text-accent border border-line text-xs font-mono font-bold transition focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr('Reset Defaults')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pb-2.5 mb-3 border-b border-line flex flex-wrap items-center justify-between gap-3 max-w-3xl shrink-0">
          <p className="text-xs text-fg-muted">
            {tr('↑↓ Move · ← → or Space Change / Toggle · Y / N Yes or No · Enter Next')}
          </p>
          <div className="flex items-center gap-2">
            {savedToast && (
              <span role="status" className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface text-success border border-success text-xs font-medium">
                <Check className="w-3.5 h-3.5" />
                <span>{savedToast}</span>
              </span>
            )}
            <button
              type="button"
              data-config-action="true"
              onClick={() => void resetDefaults()}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface hover:bg-surface-subtle text-accent border border-line text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr('Reset Defaults')}</span>
            </button>
          </div>
        </div>
      )}

      <div className={`flex-1 overflow-y-auto space-y-5 max-w-3xl ${embedded ? 'py-1 pr-1' : 'px-6 py-4'}`}>
        <section className="space-y-1.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-subtle border-l-4 border-accent text-xs font-bold uppercase tracking-wider text-accent">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{tr('Voucher Entry & Safety Controls')}</span>
          </div>

          <div className="space-y-1.5">
            <OptionRow<'gateway' | 'dashboard'>
              label="Home Screen Style"
              hint={`Choose Classic Gateway Menu or Home Summary Cards (Ctrl+H on Home) · ${INDUSTRY_RECOMMENDATIONS.round_off.shortBadge}`}
              value={homeMode}
              options={[
                { value: 'gateway', label: 'Gateway Menu' },
                { value: 'dashboard', label: 'Dashboard Cards' }
              ]}
              onChange={(next) =>
                void handleUpdate(
                  { homeLayoutMode: next },
                  next === 'gateway' ? 'Home set to Gateway Menu' : 'Home set to Dashboard Cards'
                )
              }
            />

            <OptionRow<'simple' | 'classic'>
              label="Default Payment / Receipt Style"
              hint="Simple forms for daily entries or Double-Entry Dr/Cr table (Ctrl+H in vouchers)"
              value={entryMode}
              options={[
                { value: 'simple', label: 'Simple Entry' },
                { value: 'classic', label: 'Double Entry (Dr/Cr)' }
              ]}
              onChange={(next) => {
                const vis = next === 'simple';
                setIsVisualMode(vis);
                void handleUpdate({ defaultVisualMode: vis }, vis ? 'Simple Entry selected' : 'Double Entry (Dr/Cr) selected');
              }}
            />

            <OptionRow<'DrCr' | 'ByTo'>
              label="Debit / Credit Labels"
              hint="Choose Dr/Cr or traditional By/To display in accounting entries"
              value={drCrMode}
              options={[
                { value: 'DrCr', label: 'Dr / Cr' },
                { value: 'ByTo', label: 'By / To' }
              ]}
              onChange={(next) =>
                void handleUpdate({ drCrLabelMode: next }, `Labels set to ${next === 'DrCr' ? 'Dr / Cr' : 'By / To'}`)
              }
            />

            <ConfigureToggleRow
              label="Smart Auto-Suggested Narration"
              description="Auto-fill narration from voucher type, party, reference, and entered amount"
              checked={pluginSettings.autoNarration !== false}
              onToggle={() => void toggleSetting('autoNarration', 'Smart auto-narration')}
            />

            <ConfigureToggleRow
              label="Warn on Negative Cash or Stock"
              description="Alert before saving if cash ledger or stock quantity goes below zero"
              checked={pluginSettings.warnNegativeBalance !== false}
              onToggle={() => void toggleSetting('warnNegativeBalance', 'Negative balance warnings')}
            />

            <ConfigureToggleRow
              label="Check Party Credit Limits"
              description="Warn on Sales vouchers when party dues exceed the configured credit limit"
              checked={pluginSettings.enforceCreditLimit !== false}
              onToggle={() => void toggleSetting('enforceCreditLimit', 'Party credit limit checks')}
            />

            <ConfigureToggleRow
              label="Block Sales Exceeding Credit Limit"
              description="Prevent posting a Sales bill if the customer credit limit is exceeded"
              checked={Boolean(pluginSettings.blockCreditLimit)}
              onToggle={() => void toggleSetting('blockCreditLimit', 'Strict credit limit block')}
            />
          </div>
        </section>

        <ConfigurePrintingSection
          pluginSettings={pluginSettings}
          onUpdate={(patch, toast) => void handleUpdate(patch, toast)}
          onToggle={(key, label) => void toggleSetting(key, label)}
        />
      </div>
    </div>
  );
};
