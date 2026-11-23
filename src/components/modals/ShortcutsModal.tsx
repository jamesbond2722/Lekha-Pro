import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  getShortcutsByCategory, 
  getShortcutsByScope, 
  ShortcutScope 
} from '../../shortcuts/shortcutMap';
import { Keyboard, X, Sparkles } from 'lucide-react';

export const ShortcutsModal: React.FC = () => {
  const { 
    isShortcutsModalOpen, 
    setIsShortcutsModalOpen, 
    activeTab, 
    isVoucherModalOpen, 
    isMasterModalOpen 
  } = useApp();

  if (!isShortcutsModalOpen) return null;

  // Determine current screen scope and friendly name
  let currentScope: ShortcutScope = 'global';
  let screenTitle = 'Home Gateway';

  if (isVoucherModalOpen || activeTab?.view === 'vouchers') {
    currentScope = 'voucher';
    screenTitle = 'Voucher Entry';
  } else if (
    activeTab?.view === 'daybook' || 
    activeTab?.view === 'trialBalance' || 
    activeTab?.view === 'pnl' || 
    activeTab?.view === 'balanceSheet' || 
    activeTab?.view === 'stockSummary' || 
    activeTab?.view === 'gstSummary'
  ) {
    currentScope = 'report';
    screenTitle = activeTab.title || 'Accounting Report';
  } else if (isMasterModalOpen || activeTab?.view === 'masters') {
    currentScope = 'list';
    screenTitle = 'Masters & Chart of Accounts';
  }

  const screenShortcuts = getShortcutsByScope(currentScope).filter(s => s.scope === currentScope && s.scope !== 'global');
  const tabShortcuts = getShortcutsByCategory('Tabs');
  const functionKeys = getShortcutsByCategory('FunctionRibbon');
  const globalShortcuts = getShortcutsByCategory('Global');
  const gatewayLetters = getShortcutsByCategory('Gateway');

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col text-slate-100">
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Keyboard className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Keyboard Shortcuts Cheatsheet (F1 / Ctrl+/)
            </h2>
          </div>
          <button
            onClick={() => setIsShortcutsModalOpen(false)}
            className="text-slate-400 hover:text-white p-1"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Active Screen Context Banner */}
          <div className="bg-[#0B1A2C] border border-[#2C4F76] rounded-lg p-2.5 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-[#F7B500]" />
              <span className="text-slate-300">Active Screen:</span>
              <span className="font-bold text-white uppercase tracking-wide bg-[#153457] px-2 py-0.5 rounded border border-[#203F64]">
                {screenTitle}
              </span>
            </div>
            <span className="text-slate-400 text-xs">Scope: <code className="text-sky-300">{currentScope}</code></span>
          </div>

          {/* Screen-Specific Shortcuts if any exist */}
          {screenShortcuts.length > 0 && (
            <div>
              <h3 className="font-mono font-bold uppercase text-amber-400 border-b border-[#2C4F76] pb-1 mb-2 flex items-center gap-1.5">
                ★ Shortcuts for {screenTitle}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {screenShortcuts.map((item) => (
                  <div key={item.id} className="flex items-center justify-between bg-[#132A45] p-2 rounded border border-amber-500/40">
                    <kbd className="bg-[#1A3D66] text-amber-300 font-mono font-bold px-2 py-0.5 rounded border border-amber-500/50">
                      {item.keyCombo}
                    </kbd>
                    <span className="text-slate-200 ml-2 text-right font-medium">{item.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Workspace Tabs Navigation */}
          <div>
            <h3 className="font-mono font-bold uppercase text-sky-400 border-b border-[#2C4F76] pb-1 mb-2">
              Workspace Tab Navigation (Ctrl+Tab / Alt+1..9)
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
              Function Ribbon Keys (F1 - F11)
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
          {currentScope === 'global' && (
            <div>
              <h3 className="font-mono font-bold uppercase text-amber-300 border-b border-[#2C4F76] pb-1 mb-2">
                Gateway Letter Hotkeys (Press on dashboard)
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
          )}
        </div>
      </div>
    </div>
  );
};
