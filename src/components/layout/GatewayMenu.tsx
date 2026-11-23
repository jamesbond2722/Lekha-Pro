import React from 'react';
import { useApp } from '../../context/AppContext';
import { KeyboardList } from '../common/KeyboardList';
import { ChevronRight } from 'lucide-react';
import { buildGatewayMenuItems } from './gatewayMenuItems';
import { useFeature } from '../../hooks/useFeature';
import { isViewEnabled } from '../../config/releaseScope';

export const GatewayMenu: React.FC = () => {
  const { 
    activeView, 
    setActiveView, 
    openVoucherModal, 
    openMasterModal 
  } = useApp();

  const isInventoryEnabled = useFeature('inventory');
  const isGstEnabled = useFeature('gst');

  const rawMenuItems = buildGatewayMenuItems(
    activeView,
    setActiveView,
    openVoucherModal,
    openMasterModal
  );

  // Filter items by feature flag gating and by the v1.0 release scope
  const allMenuItems = rawMenuItems.filter((item) => {
    if (item.view && !isViewEnabled(item.view)) return false;
    if (item.featureFlag === 'inventory' && !isInventoryEnabled) return false;
    if (item.featureFlag === 'gst' && !isGstEnabled) return false;
    return true;
  });

  return (
    <div className="w-80 bg-[#102840] border-l border-[#2C4F76] flex flex-col select-none overflow-y-auto shrink-0 shadow-lg">
      {/* Tally Gateway Header Box */}
      <div className="bg-[#1B3A5B] p-3 border-b border-[#2C4F76] text-center shadow-inner">
        <h2 className="text-sm font-bold text-white tracking-wide uppercase font-mono">
          Gateway of LekhaPro
        </h2>
        <p className="text-xs text-amber-300 mt-0.5">TallyPrime Navigation Center</p>
      </div>

      <div className="p-2.5 flex-1 space-y-1">
        <KeyboardList
          items={allMenuItems}
          getKey={(item) => item.keyChar}
          getText={(item) => item.title}
          onEnter={(item) => item.action()}
          renderItem={(item, idx, isSelected) => {
            const Icon = item.icon;
            const isFirstInSection = idx === 0 || allMenuItems[idx - 1].section !== item.section;

            return (
              <div key={item.keyChar}>
                {isFirstInSection && (
                  <div className="mt-3 mb-1 text-xs font-mono font-bold uppercase tracking-wider text-[#F7B500] border-b border-[#2C4F76] pb-1 px-2 flex justify-between items-center">
                    <span>{item.section}</span>
                    <span className="text-[9px] text-slate-400 font-normal">Press Letter</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={item.action}
                  className={`w-full group text-left px-2.5 py-1.5 rounded transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-[#F7B500] text-slate-950 font-bold shadow-md ring-1 ring-amber-300'
                      : item.active
                      ? 'bg-[#1C3E60] text-white font-semibold'
                      : 'hover:bg-[#1C3E60] text-slate-200'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-slate-950' : 'text-slate-400 group-hover:text-amber-400'}`} />
                    <div className="truncate">
                      <div className="text-xs flex items-center leading-tight">
                        {item.beforeChar && <span>{item.beforeChar}</span>}
                        <span className={`font-mono font-extrabold ${isSelected ? 'text-slate-950 underline' : 'text-[#F7B500] group-hover:text-amber-300'}`}>
                          {item.char}
                        </span>
                        <span>{item.afterChar}</span>
                      </div>
                      <div className={`text-xs truncate leading-tight ${isSelected ? 'text-slate-900' : 'text-slate-400'}`}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className={`w-3 h-3 shrink-0 transition-transform group-hover:translate-x-0.5 ${isSelected ? 'text-slate-950' : 'text-slate-500'}`} />
                </button>
              </div>
            );
          }}
        />
      </div>

      {/* Gateway Footer hint */}
      <div className="bg-[#0B1E32] p-2 border-t border-[#1C3E60] text-xs text-slate-400 text-center font-mono">
        ↑↓ Navigate • <span className="text-amber-400 font-bold">Enter</span> Select • Hotkey letter
      </div>
    </div>
  );
};
