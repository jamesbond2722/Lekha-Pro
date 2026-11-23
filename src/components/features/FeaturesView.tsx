import React, { useState, useEffect, useMemo } from 'react';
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
import { Sliders, RotateCcw, Search, Check, AlertCircle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { isFeatureImplemented } from '../../config/releaseScope';

export const FeaturesView: React.FC = () => {
  const { setActiveView } = useApp();
  const [flags, setFlags] = useState<Record<string, FeatureFlagRecord>>({});
  const [definitions, setDefinitions] = useState<FeatureDefinition[]>([]);
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    const [loadedFlags, loadedDefs, loadedProfile] = await Promise.all([
      fetchFeatureFlags(),
      fetchFeatureDefinitions(),
      fetchCompanyProfile()
    ]);
    setFlags(loadedFlags);
    setDefinitions(loadedDefs);
    setProfile(loadedProfile);
    setLoading(false);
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
      await loadData();
    }
  };

  const handleResetToDefault = async () => {
    if (!window.confirm('Reset all feature flags to industry manifest defaults?')) return;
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
    <div className="flex-1 flex flex-col bg-[#081728] text-slate-100 overflow-hidden font-sans">
      {/* Header */}
      <div className="bg-[#0F2744] border-b border-[#1C3E60] px-6 py-3 flex items-center justify-between shadow">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded hover:bg-[#1C3E60] text-slate-300 hover:text-white"
            title="Back to Dashboard (Esc)"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Sliders className="w-5 h-5 text-[#F7B500]" />
          <div>
            <h1 className="text-sm font-bold uppercase tracking-wider font-mono text-white flex items-center gap-2">
              Company Features (F11)
              {profile && (
                <span className="text-xs px-2 py-0.5 rounded bg-[#1B3A5B] text-amber-300 border border-amber-500/30 font-normal">
                  {profile.industryKey} • {profile.entityType}
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-400">
              Enable modules, statutory packs, and operational features. Disabling hides views without deleting data.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {toastMsg && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-xs font-mono animate-fade-in">
              <Check className="w-3.5 h-3.5" />
              <span>{toastMsg}</span>
            </div>
          )}
          <button
            onClick={handleResetToDefault}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-[#183654] hover:bg-[#20456B] text-amber-300 border border-[#2B5480] text-xs font-mono font-bold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Industry Default</span>
          </button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="bg-[#0B1D32] px-6 py-2.5 border-b border-[#183654] flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search features (e.g. GST, Inventory, DCB, POS, 80G)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#071322] border border-[#1C3E60] rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F7B500]"
          />
        </div>
        <div className="text-xs text-slate-400 font-mono">
          Showing {filteredDefs.length} of {definitions.length} modules
        </div>
      </div>

      {/* Feature Groups List */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
        {loading ? (
          <div className="text-center py-12 text-slate-400 font-mono text-xs">Loading features...</div>
        ) : (
          groupedDefs.map(([groupName, defs]) => (
            <div key={groupName} className="space-y-2">
              <div className="text-xs font-mono uppercase tracking-wider text-[#F7B500] font-bold pb-1 border-b border-[#183654]">
                {groupName}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {defs.map((def) => {
                  const flag = flags[def.key];
                  const isEnabled = flag?.enabled ?? false;
                  const source = flag?.source || 'user';

                  return (
                    <div
                      key={def.key}
                      onClick={() => handleToggle(def)}
                      className={`p-3.5 rounded-lg border cursor-pointer transition select-none flex flex-col justify-between ${
                        isEnabled
                          ? 'bg-[#0E2744] border-amber-500/50 hover:border-amber-400 shadow'
                          : 'bg-[#091A2E] border-[#183654] hover:border-[#244E78] opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-xs text-white">{def.label}</span>
                            {isEnabled && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded font-mono uppercase bg-emerald-950 text-emerald-300 border border-emerald-800">
                                {source}
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono text-slate-400 mt-0.5">{def.key}</div>
                        </div>

                        {/* Switch UI */}
                        <div
                          className={`w-10 h-5 flex items-center rounded-full p-0.5 transition duration-200 ${
                            isEnabled ? 'bg-[#F7B500]' : 'bg-slate-700'
                          }`}
                        >
                          <div
                            className={`bg-slate-950 w-4 h-4 rounded-full shadow-md transform transition duration-200 ${
                              isEnabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Dependencies and Affected Components */}
                      <div className="mt-3 pt-2 border-t border-[#183654] flex flex-wrap items-center gap-1.5 text-xs">
                        {def.dependsOn.length > 0 && (
                          <div className="flex items-center gap-1 text-amber-300 font-mono">
                            <AlertCircle className="w-3 h-3" />
                            <span>Requires: {def.dependsOn.join(', ')}</span>
                          </div>
                        )}
                        {def.voucherTypes.length > 0 && (
                          <span className="text-slate-400">
                            Vouchers: {def.voucherTypes.slice(0, 3).join(', ')}
                            {def.voucherTypes.length > 3 ? '...' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
