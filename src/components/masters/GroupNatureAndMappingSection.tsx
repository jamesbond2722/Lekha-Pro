import React from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

const NATURES: Array<'Asset' | 'Liability' | 'Income' | 'Expense'> = ['Asset', 'Liability', 'Income', 'Expense'];

interface GroupNatureAndMappingSectionProps {
  isPrimary: boolean;
  primaryNature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  effectiveNature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  affectsGrossProfit: boolean;
  isOverride: boolean;
  fsLineCode: string | null;
  lineDisplay: string | null;
  availableLines: Array<{ lineCode: string; label: string }>;
  onSelectPrimaryNature: (nature: 'Asset' | 'Liability' | 'Income' | 'Expense') => void;
  onToggleGrossProfit: (checked: boolean) => void;
  onToggleOverride: (checked: boolean) => void;
  onSelectLineCode: (lineCode: string | null) => void;
}

export const GroupNatureAndMappingSection: React.FC<GroupNatureAndMappingSectionProps> = ({
  isPrimary,
  primaryNature,
  effectiveNature,
  affectsGrossProfit,
  isOverride,
  fsLineCode,
  lineDisplay,
  availableLines,
  onSelectPrimaryNature,
  onToggleGrossProfit,
  onToggleOverride,
  onSelectLineCode
}) => {
  const { tr } = useTranslation();

  return (
    <>
      {isPrimary && (
        <div>
          <div className="block text-fg-muted font-semibold mb-1.5">{tr('Nature of Group (Primary Heading) *')}</div>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Accounting Nature">
            {NATURES.map((nat) => (
              <button
                key={nat}
                type="button"
                role="radio"
                aria-checked={primaryNature === nat}
                onClick={() => onSelectPrimaryNature(nat)}
                className={`py-1.5 px-2 rounded border font-semibold transition ${
                  primaryNature === nat
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-app border-line text-fg hover:border-accent'
                }`}
              >
                {tr(nat)}
              </button>
            ))}
          </div>
        </div>
      )}

      {(effectiveNature === 'Income' || effectiveNature === 'Expense') && (
        <label className="flex items-center gap-2 text-fg cursor-pointer">
          <input
            type="checkbox"
            checked={affectsGrossProfit}
            onChange={(e) => onToggleGrossProfit(e.target.checked)}
            className="rounded border-line bg-app text-accent"
          />
          <span>{tr('Does it affect Gross Profit? (Direct Income / Direct Expense)')}</span>
        </label>
      )}

      <div className="bg-app border border-line rounded-lg p-3 space-y-1.5">
        <div className="text-xs font-mono font-bold uppercase text-fg-muted">{tr('Financial Statement Mapping')}</div>
        {lineDisplay ? (
          <div className="text-success font-medium flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-success shrink-0" />
            <span>{lineDisplay}</span>
          </div>
        ) : (
          <div className="text-danger font-medium flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-danger shrink-0" />
            <span>{tr('Unmapped group: Please select a statement section below')}</span>
          </div>
        )}
      </div>

      {!isPrimary && (
        <div className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            id="chkOverride"
            checked={isOverride}
            onChange={(e) => onToggleOverride(e.target.checked)}
            className="rounded border-line bg-app text-accent focus:ring-0"
          />
          <label htmlFor="chkOverride" className="text-fg-muted cursor-pointer">
            {tr('Override statement line (Advanced)')}
          </label>
        </div>
      )}

      {(isPrimary || isOverride) && (
        <div>
          <label htmlFor="group-statement-line-select" className="block text-fg-muted font-semibold mb-1">
            {tr('Statement Line Section *')}
          </label>
          <select
            id="group-statement-line-select"
            value={fsLineCode || ''}
            onChange={(e) => onSelectLineCode(e.target.value || null)}
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
          >
            {availableLines.map((item) => (
              <option key={item.lineCode} value={item.lineCode}>
                {item.label} ({item.lineCode})
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
};
