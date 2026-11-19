import React from 'react';
import { useApp } from '../../context/AppContext';
import { getShortcutsByCategory } from '../../shortcuts/shortcutMap';
import { Keyboard, X } from 'lucide-react';

export const ShortcutsModal: React.FC = () => {
  const { isShortcutsModalOpen, setIsShortcutsModalOpen } = useApp();

  if (!isShortcutsModalOpen) return null;

  const tabShortcuts = getShortcutsByCategory('Tabs');
  const functionKeys = getShortcutsByCategory('FunctionRibbon');
  const globalShortcuts = getShortcutsByCategory('Global');
  const gatewayLetters = getShortcutsByCategory('Gateway');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col text-slate-100">
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Keyboard className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Tally & Keyboard Shortcuts Cheatsheet
            </h2>
          </div>
          <button
            onClick={() => setIsShortcutsModalOpen(false)}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Workspace Tabs Navigation */}
          <div>
            <h3 className="font-mono font-bold uppercase text-sky-400 border-b border-[#2C4F76] pb-1 mb-2">
              Workspace Tab Navigation (Ctrl + Tab / Alt + 1..9)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {tabShortcuts.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#153457] text-sky-300 font-mono font-bold px-2 py-0.5 rounded border border-[#2C4F76]">
                    {item.keyCombo}
                  </kbd>
                  <span className="text-slate-300 ml-2 text-right">{item.description}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Function keys */}
          <div>
            <h3 className="font-mono font-bold uppercase text-[#F7B500] border-b border-[#2C4F76] pb-1 mb-2">
              Function Ribbon Keys (F2 - F11)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {functionKeys.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#153457] text-[#F7B500] font-mono font-bold px-2 py-0.5 rounded border border-[#2C4F76]">
                    {item.keyCombo}
                  </kbd>
                  <span className="text-slate-300 ml-2 text-right">{item.description}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Global Shortcuts */}
          <div>
            <h3 className="font-mono font-bold uppercase text-emerald-400 border-b border-[#2C4F76] pb-1 mb-2">
              Global Action Shortcuts
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {globalShortcuts.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#153457] text-emerald-400 font-mono font-bold px-2 py-0.5 rounded border border-[#2C4F76]">
                    {item.keyCombo}
                  </kbd>
                  <span className="text-slate-300 ml-2 text-right">{item.description}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Gateway Hotkeys */}
          <div>
            <h3 className="font-mono font-bold uppercase text-amber-300 border-b border-[#2C4F76] pb-1 mb-2">
              Gateway Letter Hotkeys (Press anytime on dashboard)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {gatewayLetters.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#153457] text-amber-400 font-mono font-bold px-2 py-0.5 rounded border border-[#2C4F76]">
                    {item.keyCombo}
                  </kbd>
                  <span className="text-slate-300 ml-2 text-right">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
