import React, { useState } from 'react';
import { Godown } from '../../types';
import { Warehouse } from 'lucide-react';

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
    <div className="border border-[#1E3B5C] rounded-lg p-2.5 bg-[#081729]">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-1.5 text-slate-200 font-semibold">
          <Warehouse className="w-3.5 h-3.5 text-amber-400" />
          <span>Opening Stock per Godown / Location</span>
        </div>
        <button
          type="button"
          onClick={() => setShowGodowns(!showGodowns)}
          className="text-[11px] text-amber-300 hover:underline font-mono"
        >
          {showGodowns ? 'Hide Details' : 'Configure Godowns'}
        </button>
      </div>

      {showGodowns ? (
        <div className="mt-2 space-y-2 pt-2 border-t border-[#193352]">
          {godowns.map((g) => (
            <div key={g.id} className="grid grid-cols-12 gap-2 items-center text-[11px]">
              <div className="col-span-5 text-slate-300 font-medium">
                {g.name} {g.isDefault ? '(Main)' : ''}
              </div>
              <div className="col-span-3">
                <input
                  type="number"
                  placeholder="Qty"
                  value={godownMap[g.id]?.qty || ''}
                  onChange={(e) => onGodownChange(g.id, 'qty', e.target.value)}
                  className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  placeholder="Rate ₹"
                  value={godownMap[g.id]?.rate || ''}
                  onChange={(e) => onGodownChange(g.id, 'rate', e.target.value)}
                  className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1 text-white font-mono"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 mt-1">
          Available across {godowns.length} godown(s). Click "Configure Godowns" to specify breakdown.
        </p>
      )}
    </div>
  );
};
