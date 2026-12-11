import React, { useState } from 'react';
import { Godown } from '../../types';
import { Warehouse } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

interface GodownAllocationSectionProps {
  godowns: Godown[];
  godownMap: Record<string, { qty: string; rate: string }>;
  onGodownChange: (godownId: string, field: 'qty' | 'rate', val: string) => void;
}

export const GodownAllocationSection: React.FC<GodownAllocationSectionProps> = ({
  godowns,
  godownMap,
  onGodownChange
}) => {
  const [showGodowns, setShowGodowns] = useState(false);

  return (
    <div className="border border-line rounded-lg p-2.5 bg-app">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-1.5 text-fg font-semibold">
          <Warehouse className="w-3.5 h-3.5 text-accent" />
          <span>Opening Stock per Godown / Location</span>
        </div>
        <button
          type="button"
          onClick={() => setShowGodowns(!showGodowns)}
          className="text-xs text-accent hover:underline font-mono"
        >
          {showGodowns ? 'Hide Details' : 'Configure Godowns'}
        </button>
      </div>

      {showGodowns ? (
        <div className="mt-2 space-y-2 pt-2 border-t border-line">
          {godowns.map((g) => (
            <div key={g.id} className="grid grid-cols-12 gap-2 items-center text-xs">
              <div className="col-span-5 text-fg-muted font-medium">
                {g.name} {g.isDefault ? '(Main)' : ''}
              </div>
              <div className="col-span-3">
                <NumericTextInput
                  maxDecimals={3}
                  placeholder="Qty"
                  value={godownMap[g.id]?.qty || ''}
                  onChange={(e) => onGodownChange(g.id, 'qty', e.target.value)}
                  className="w-full bg-app border border-line rounded px-2 py-1 text-fg font-mono"
                />
              </div>
              <div className="col-span-4">
                <NumericTextInput
                  maxDecimals={2}
                  placeholder="Rate ₹"
                  value={godownMap[g.id]?.rate || ''}
                  onChange={(e) => onGodownChange(g.id, 'rate', e.target.value)}
                  className="w-full bg-app border border-line rounded px-2 py-1 text-fg font-mono"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-fg-muted mt-1">
          Available across {godowns.length} godown(s). Click "Configure Godowns" to specify breakdown.
        </p>
      )}
    </div>
  );
};
