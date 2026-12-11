import React, { useEffect, useState } from 'react';
import { ArrowLeft, Cpu, FileCheck, Languages, Palette, Settings, Sliders, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FeaturesView } from '../features/FeaturesView';
import { ConfigureView } from '../features/ConfigureView';
import { LanguageFontPanel } from '../modals/LanguageFontPanel';
import { AppearanceThemePanel } from '../modals/AppearanceThemePanel';
import { SettingsTaxGstPanel } from './SettingsTaxGstPanel';
import { AiModelsSettingsPanel } from './AiModelsSettingsPanel';
import { useTranslation } from '../../i18n/LanguageContext';

export type SettingsSection = 'vouchers' | 'features' | 'language' | 'appearance' | 'gst' | 'aiModels';

interface SettingsHubViewProps {
  defaultSection?: SettingsSection;
}

const SECTIONS: Array<{
  id: SettingsSection;
  label: string;
  desc: string;
  icon: React.ElementType;
}> = [
  {
    id: 'vouchers',
    label: 'Voucher & Printing (F12)',
    desc: 'Entry mode, labels, narrations, invoice printing',
    icon: SlidersHorizontal
  },
  {
    id: 'features',
    label: 'Company Modules (F11)',
    desc: 'Turn GST, Inventory, Godowns & Cost Centres on/off',
    icon: Sliders
  },
  {
    id: 'gst',
    label: 'GST & Tax Setup',
    desc: 'Company TAN for TDS, branch GSTINs & HSN tax slabs',
    icon: FileCheck
  },
  {
    id: 'language',
    label: 'Language & Fonts',
    desc: 'App script, Bilingual mode, Ledger names & print fonts',
    icon: Languages
  },
  {
    id: 'aiModels',
    label: 'AI Models (Offline)',
    desc: 'OCR & Speech model status, folder & self-test',
    icon: Cpu
  },
  {
    id: 'appearance',
    label: 'Theme & Text Size',
    desc: 'Light / paper / dark colours & comfortable reading size',
    icon: Palette
  }
];

export const SettingsHubView: React.FC<SettingsHubViewProps> = ({ defaultSection = 'vouchers' }) => {
  const { activeCompany, activeView, activeTab, closeActiveTab } = useApp();
  const { tr } = useTranslation();

  const metaTab = activeTab?.metadata?.settingsTab as SettingsSection | undefined;
  const resolvedInitial: SettingsSection =
    metaTab || (activeView === 'features' ? 'features' : defaultSection);

  const [section, setSection] = useState<SettingsSection>(resolvedInitial);
  const contentRef = React.useRef<HTMLElement>(null);

  useEffect(() => {
    if (metaTab) {
      setSection(metaTab);
    } else if (activeView === 'features') {
      setSection('features');
    } else if (activeView === 'configure') {
      setSection((prev) => (prev === 'features' ? 'vouchers' : prev));
    }
  }, [metaTab, activeView]);

  return (
    <div className="flex-1 flex flex-col bg-app text-fg overflow-hidden">
      {/* Unified Header */}
      <div className="bg-surface border-b border-line px-5 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => closeActiveTab()}
            className="p-1.5 rounded-lg bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg transition"
            title="Back (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0">
            <Settings className="w-4 h-4" />
          </span>
          <div>
            <h1 className="text-base font-bold text-fg">
              {tr('Settings & Preferences')}
            </h1>
            <p className="text-xs text-fg-muted">
              {activeCompany?.name || tr('All company, voucher, language & display controls in one place')}
            </p>
          </div>
        </div>
      </div>

      {/* Left Categories + Right Panel */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        <aside
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              e.preventDefault();
              const cur = SECTIONS.findIndex((s) => s.id === section);
              const delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
              const next = (cur + delta + SECTIONS.length) % SECTIONS.length;
              setSection(SECTIONS[next].id);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const firstControl = contentRef.current?.querySelector<HTMLElement>(
                '[role="switch"], [data-config-option="true"], [data-config-row="true"], select, input:not(:disabled)'
              );
              firstControl?.focus();
            }
          }}
          className="md:w-64 shrink-0 bg-surface border-b md:border-b-0 md:border-r border-line p-3 flex md:flex-col gap-1.5 overflow-x-auto"
        >
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left transition shrink-0 md:shrink ${
                  active
                    ? 'bg-accent-soft border border-accent/40 text-accent'
                    : 'hover:bg-surface-subtle text-fg-secondary hover:text-fg border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className={`text-xs ${active ? 'font-bold text-fg' : 'font-semibold'}`}>
                    {tr(item.label)}
                  </div>
                  <div className="text-[11px] text-fg-muted hidden md:block leading-snug mt-0.5">
                    {tr(item.desc)}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        <section ref={contentRef} className="flex-1 min-h-0 overflow-y-auto p-5 bg-app">
          {section === 'vouchers' && <ConfigureView embedded />}
          {section === 'features' && <FeaturesView embedded />}
          {section === 'gst' && <SettingsTaxGstPanel />}
          {section === 'language' && (
            <div className="max-w-3xl bg-surface border border-line rounded-xl p-5 shadow-sm">
              <LanguageFontPanel />
            </div>
          )}
          {section === 'aiModels' && (
            <div className="p-4"><AiModelsSettingsPanel /></div>
          )}
          {section === 'appearance' && (
            <div className="max-w-3xl bg-surface border border-line rounded-xl p-5 shadow-sm">
              <AppearanceThemePanel />
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
