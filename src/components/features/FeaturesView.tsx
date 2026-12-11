import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  fetchFeatureFlags, 
  fetchFeatureDefinitions, 
  updateFeatureFlag, 
  resetFeaturesToIndustry,
  fetchCompanyProfile,
  FeatureDefinition, 
  FeatureFlagRecord, 
  CompanyProfile 
} from '../../services/featureService';
import { insertEditLogEntry } from '../../services/editLogService';
import { useApp } from '../../context/AppContext';
import { Sliders, RotateCcw, Search, Check, AlertCircle, ArrowLeft } from 'lucide-react';
import { FeatureToggleCard } from './FeatureToggleCard';
import { InventoryPolicyCard } from './InventoryPolicyCard';
import { isFeatureImplemented } from '../../config/releaseScope';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import { useTranslation } from '../../i18n/LanguageContext';
import { appConfirm } from '../../utils/appDialog';

export const FeaturesView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { setActiveView } = useApp();
  const { tr } = useTranslation();
  const listContainerRef = useRef<HTMLDivElement>(null);
  const { handleKeyDown: handleFeatureKeyDown } = useConfigKeyNavigation({
    containerRef: listContainerRef,
    enabled: true,
    autoFocusFirst: embedded
  });
  const [flags, setFlags] = useState<Record<string, FeatureFlagRecord>>({});
  const [definitions, setDefinitions] = useState<FeatureDefinition[]>([]);
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [loadedFlags, loadedDefs, loadedProfile] = await Promise.all([
        fetchFeatureFlags(),
        fetchFeatureDefinitions(),
        fetchCompanyProfile()
      ]);
      setFlags(loadedFlags);
      setDefinitions(loadedDefs);
      setProfile(loadedProfile);
      if (loadedDefs.length === 0) {
        setLoadError('Feature definitions could not be loaded from templates.');
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Could not load company features.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleToggle = async (def: FeatureDefinition) => {
    const isCurrentlyEnabled = flags[def.key]?.enabled ?? false;
    const targetState = !isCurrentlyEnabled;

    const ok = await updateFeatureFlag(def.key, targetState, 'user');
    if (ok) {
      await insertEditLogEntry({
        entity_type: 'feature_flags',
        entity_id: def.key,
        action: 'SETTING',
        prev_snapshot: { enabled: isCurrentlyEnabled },
        curr_snapshot: { enabled: targetState },
        reason: `Toggled feature ${def.label} to ${targetState ? 'Enabled' : 'Disabled'}`
      });

      showToast(`Feature "${def.label}" ${targetState ? 'Enabled' : 'Disabled'}`);
      window.dispatchEvent(new Event('lekhapro_features_changed'));
      await loadData();
    }
  };

  const handleResetToDefault = async () => {
    if (!(await appConfirm('Reset all feature flags to industry manifest defaults?', 'Reset Features'))) return;
    const ok = await resetFeaturesToIndustry();
    if (ok) {
      await insertEditLogEntry({
        entity_type: 'feature_flags',
        entity_id: 'ALL',
        action: 'SETTING',
        prev_snapshot: flags,
        curr_snapshot: { resetTo: profile?.industryKey },
        reason: `Reset feature flags to industry defaults (${profile?.industryKey})`
      });
      showToast('Reset features to industry defaults');
      await loadData();
    }
  };

  const filteredDefs = useMemo(() => {
    // Only features that are actually implemented are listed (KILO_MASTER_PROMPT A6).
    const released = definitions.filter((d) => isFeatureImplemented(d.key));
    const q = search.trim().toLowerCase();
    if (!q) return released;
    return released.filter(
      (d) =>
        d.label.toLowerCase().includes(q) ||
        d.key.toLowerCase().includes(q) ||
        d.group.toLowerCase().includes(q)
    );
  }, [definitions, search]);

  const groupedDefs = useMemo(() => {
    const map = new Map<string, FeatureDefinition[]>();
    for (const d of filteredDefs) {
      const list = map.get(d.group) || [];
      list.push(d);
      map.set(d.group, list);
    }
    return Array.from(map.entries());
  }, [filteredDefs]);

  return (
    <div ref={listContainerRef} onKeyDown={handleFeatureKeyDown} className="flex-1 flex flex-col bg-app text-fg overflow-hidden font-sans">
      {!embedded && (
        <div className="bg-app border-b border-line px-6 py-3 flex items-center justify-between shadow">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setActiveView('dashboard')}
              className="p-1.5 rounded hover:bg-surface text-fg-muted hover:text-fg"
              title="Back to Dashboard (Esc)"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <Sliders className="w-5 h-5 text-accent" />
            <div>
              <h1 className="text-sm font-bold uppercase tracking-wider font-mono text-fg flex items-center gap-2">
                {tr('Company Features')} (F11)
                {profile && (
                  <span className="text-xs px-2 py-0.5 rounded bg-surface text-accent border border-accent font-normal">
                    {profile.industryKey} • {profile.entityType}
                  </span>
                )}
              </h1>
              <p className="text-xs text-fg-muted">
                {tr('Enable modules, statutory packs, and operational features. Disabling hides views without deleting data.')}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {toastMsg && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded bg-app text-success border border-success text-xs font-mono animate-fade-in">
                <Check className="w-3.5 h-3.5" />
                <span>{toastMsg}</span>
              </div>
            )}
            <button
              type="button"
              data-config-action="true"
              onClick={handleResetToDefault}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-surface hover:bg-surface text-accent border border-line text-xs font-mono font-bold transition focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Industry Default</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className={`bg-app border-b border-line flex flex-wrap items-center justify-between gap-3 ${embedded ? 'pb-3 mb-2' : 'px-6 py-2.5'}`}>
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-fg-muted absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search features (e.g. GST, Inventory, Cost Centres)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-surface border border-line rounded-lg pl-9 pr-3 py-1.5 text-xs text-fg placeholder-fg-muted focus:outline-none focus:border-accent"
          />
        </div>
        <div className="flex items-center gap-2">
          {embedded && toastMsg && (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface text-success border border-success text-xs font-medium">
              <Check className="w-3.5 h-3.5" />
              <span>{toastMsg}</span>
            </span>
          )}
          <span className="text-xs text-fg-muted">
            Showing {filteredDefs.length} modules
          </span>
          {embedded && (
            <button
              type="button"
              data-config-action="true"
              onClick={handleResetToDefault}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-subtle text-accent border border-line text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr('Reset Defaults')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Feature Groups List */}
      <div className={`flex-1 overflow-y-auto space-y-5 max-w-3xl ${embedded ? 'py-2 pr-1' : 'px-6 py-4'}`}>
        {loading ? (
          <div className="text-center py-12 text-fg-muted font-mono text-xs">Loading features...</div>
        ) : loadError ? (
          <div role="alert" className="border border-danger bg-surface text-danger rounded p-4 text-xs space-y-2">
            <div className="font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1 rounded bg-accent text-accent-fg font-bold"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <InventoryPolicyCard onSaved={showToast} />
            {groupedDefs.map(([groupName, defs]) => (
            <div key={groupName} className="space-y-1.5">
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface-subtle border-l-4 border-accent text-xs font-bold uppercase tracking-wider text-accent">
                <span>{groupName}</span>
                <span className="text-[10px] font-normal text-fg-muted">{defs.length} features</span>
              </div>
              <div className="space-y-1.5">
                {defs.map((def) => (
                  <FeatureToggleCard
                    key={def.key}
                    def={def}
                    flag={flags[def.key]}
                    onToggle={handleToggle}
                  />
                ))}
              </div>
            </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};
