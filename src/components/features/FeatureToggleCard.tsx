import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { FeatureDefinition, FeatureFlagRecord } from '../../services/featureService';
import { useTranslation } from '../../i18n/LanguageContext';

interface FeatureToggleCardProps {
  def: FeatureDefinition;
  flag?: FeatureFlagRecord;
  onToggle: (def: FeatureDefinition) => void;
}

export const FeatureToggleCard: React.FC<FeatureToggleCardProps> = ({ def, flag, onToggle }) => {
  const { tr } = useTranslation();
  const isEnabled = flag?.enabled ?? false;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isEnabled}
      onClick={() => onToggle(def)}
      className={`w-full text-left px-3 py-2.5 rounded-lg border transition select-none flex items-center justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent focus:bg-accent-soft/20 ${
        isEnabled ? 'bg-surface border-accent/60' : 'bg-surface border-line hover:border-accent/60'
      }`}
    >
      <div className="min-w-0">
        <div className="font-bold text-xs text-fg">{tr(def.label)}</div>
        {(def.dependsOn.length > 0 || def.voucherTypes.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-fg-muted mt-0.5">
            {def.dependsOn.length > 0 && (
              <span className="inline-flex items-center gap-1 text-accent">
                <AlertCircle className="w-3 h-3" />
                <span>{tr('Requires')}: {def.dependsOn.map((d) => d.replace(/^enable_/, '').replace(/_/g, ' ')).join(', ')}</span>
              </span>
            )}
            {def.voucherTypes.length > 0 && (
              <span>{tr('Applies to')}: {def.voucherTypes.join(', ')}</span>
            )}
          </div>
        )}
      </div>

      <span
        className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded border shrink-0 ${
          isEnabled ? 'bg-accent text-accent-fg border-accent' : 'bg-app text-fg-muted border-line'
        }`}
      >
        {tr(isEnabled ? 'Yes' : 'No')}
      </span>
    </button>
  );
};
