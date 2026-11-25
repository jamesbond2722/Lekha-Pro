import React, { useState, useEffect } from 'react';
import { WizardData } from './WizardSteps';
import { fetchFeatureDefinitions, FeatureDefinition } from '../../../services/featureService';
import { Check, AlertCircle, Info } from 'lucide-react';
import { isFeatureImplemented } from '../../../config/releaseScope';

interface StepProps {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
}

export const StepFeatures: React.FC<StepProps> = ({ data, updateData }) => {
  const [definitions, setDefinitions] = useState<FeatureDefinition[]>([]);

  useEffect(() => {
    // Only implemented modules are offered in this release.
    fetchFeatureDefinitions().then((defs) => setDefinitions(defs.filter((d) => isFeatureImplemented(d.key))));
  }, []);

  const handleToggle = (def: FeatureDefinition) => {
    const isCurrentlyOn = data.selectedFeatures.includes(def.key);
    let nextFeatures = [...data.selectedFeatures];

    if (isCurrentlyOn) {
      nextFeatures = nextFeatures.filter((k) => k !== def.key);
    } else {
      // Add this feature and its prerequisites, but never switch on a module
      // that is not built yet: an unbuilt module must not be enabled by a
      // dependency the user cannot see.
      nextFeatures.push(def.key);
      if (def.dependsOn && def.dependsOn.length > 0) {
        for (const dep of def.dependsOn) {
          if (!nextFeatures.includes(dep) && isFeatureImplemented(dep)) {
            nextFeatures.push(dep);
          }
        }
      }
    }
    updateData({ selectedFeatures: nextFeatures });
  };

  return (
    <div className="space-y-3 text-xs font-sans">
      <div>
        <div className="text-xs font-mono text-amber-300 font-bold uppercase">
          Step 6: Review & Customize Features
        </div>
        <p className="text-xs text-slate-400">
          Pre-selected for your industry. Toggle any feature on or off. You can change these anytime in Features (F11).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
        {definitions.map((def) => {
          const isChecked = data.selectedFeatures.includes(def.key);
          return (
            <div
              key={def.key}
              onClick={() => handleToggle(def)}
              className={`p-2.5 rounded-lg border cursor-pointer select-none transition flex flex-col justify-between ${
                isChecked
                  ? 'bg-[#183C66] border-amber-500/60 text-white shadow-sm'
                  : 'bg-[#0B1A2C] border-[#1C3E60] text-slate-400 hover:border-[#2C4F76]'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div>
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <span className={isChecked ? 'text-white' : 'text-slate-300'}>{def.label}</span>
                  </div>
                  <div className="text-xs font-mono text-slate-400">{def.group}</div>
                </div>

                <div
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition ${
                    isChecked
                      ? 'bg-[#F7B500] border-[#F7B500] text-slate-950 font-bold'
                      : 'border-slate-600 bg-[#0B1A2C]'
                  }`}
                >
                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </div>

              {def.dependsOn.length > 0 && (
                <div className="mt-2 text-[9px] font-mono text-amber-400/80 flex items-center gap-1">
                  <Info className="w-3 h-3 shrink-0" />
                  <span>Prerequisite: {def.dependsOn.join(', ')}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
