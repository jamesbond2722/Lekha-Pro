import React, { useState } from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { usePluginApi } from '../plugin/usePluginApi';
import { formatPaise } from '../../shared/money';
import { SegmentedControl } from '../ui/SegmentedControl';
import { PluginAddonsTab } from './PluginAddonsTab';
import { AiPluginStudioView } from '../plugin/AiPluginStudioView';

type AddonHubSection = 'builtIn' | 'myAddons' | 'library' | 'advanced';

/**
 * Clean 4-Tab AI & User Plugins Studio:
 *   Built-in Features | My Add-ons | Add-on Library (10) | Build / Advanced
 */
export const PluginsView: React.FC = () => {
  const { pluginSettings, updatePluginSettings, setActiveView, openTab } = useApp();
  const [section, setSection] = useState<AddonHubSection>('myAddons');
  const pluginApi = usePluginApi();

  const handleToggle = (key: string) => {
    updatePluginSettings({ [key]: !pluginSettings[key as keyof typeof pluginSettings] });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4 bg-app text-fg">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line bg-surface px-4 py-3 rounded-lg">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded-md bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg"
            title="Back to Home (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-base font-bold text-fg flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent to-info text-accent-fg flex items-center justify-center shadow-sm ring-2 ring-accent/25">
                <Sparkles className="w-4 h-4" />
              </span>
              <span>AI &amp; User Plugins Studio</span>
            </h1>
            <p className="text-xs text-fg-muted">
              100% offline add-ons, read-only reports, starter library, and AI prompt builder
            </p>
          </div>
        </div>

        <SegmentedControl
          ariaLabel="Add-ons section"
          value={section}
          onChange={setSection}
          options={[
            { value: 'builtIn', label: 'Built-in Features' },
            { value: 'myAddons', label: 'My Add-ons' },
            { value: 'library', label: 'Add-on Library (10)' },
            { value: 'advanced', label: 'Build / Advanced' },
          ]}
        />
      </header>

      {section === 'builtIn' && (
        <PluginAddonsTab
          pluginSettings={pluginSettings}
          onToggleSetting={handleToggle}
          onUpdateSettings={updatePluginSettings}
          onOpenEditLog={() =>
            openTab ? openTab('editLog', 'Audit Trail') : setActiveView('editLog')
          }
        />
      )}

      {section === 'myAddons' && (
        <div className="bg-surface border border-line rounded-lg p-3">
          <AiPluginStudioView api={pluginApi} formatPaise={formatPaise} forcedTab="list" />
        </div>
      )}

      {section === 'library' && (
        <div className="bg-surface border border-line rounded-lg p-3">
          <AiPluginStudioView api={pluginApi} formatPaise={formatPaise} forcedTab="library" />
        </div>
      )}

      {section === 'advanced' && (
        <div className="space-y-4">
          <div className="bg-surface border border-line rounded-lg p-3">
            <AiPluginStudioView api={pluginApi} formatPaise={formatPaise} forcedTab="install" />
          </div>
          <div className="bg-surface border border-line rounded-lg p-3">
            <AiPluginStudioView api={pluginApi} formatPaise={formatPaise} forcedTab="prompt" />
          </div>
        </div>
      )}
    </div>
  );
};
