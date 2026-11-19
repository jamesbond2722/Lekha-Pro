import React from 'react';
import { useApp } from '../../context/AppContext';
import { Keyboard, X } from 'lucide-react';

export const ShortcutsModal: React.FC = () => {
  const { isShortcutsModalOpen, setIsShortcutsModalOpen } = useApp();

  if (!isShortcutsModalOpen) return null;

  const functionKeys = [
    { key: 'F2', desc: 'Date (Change voucher / reporting date)' },
    { key: 'F4', desc: 'Contra (Bank deposit / withdrawal / inter-bank)' },
    { key: 'F5', desc: 'Payment (Money paid out for vendor or expense)' },
    { key: 'F6', desc: 'Receipt (Money received from client / income)' },
    { key: 'F7', desc: 'Journal (Adjustment & depreciation entries)' },
    { key: 'F8', desc: 'Sales (B2B / B2C Tax Invoice with Stock & GST)' },
    { key: 'F9', desc: 'Purchase (Inward supply & stock addition)' },
    { key: 'F11', desc: 'Features / Plugins (POS, WhatsApp, Columns)' },
  ];

  const globalShortcuts = [
    { key: 'Alt + G', desc: 'Go To (Search any report, voucher, or ledger)' },
    { key: 'Alt + C', desc: 'Create Master on the fly (Ledger / Stock Item)' },
    { key: 'Ctrl + A', desc: 'Quick Save current voucher without extra clicks' },
    { key: 'Esc', desc: 'Back to previous screen or close open popup' },
    { key: '?', desc: 'Open this Keyboard Shortcuts Cheatsheet' },
  ];

  const gatewayLetters = [
    { key: 'C', desc: 'Create Master' },
    { key: 'A', desc: 'Alter Masters' },
    { key: 'V', desc: 'Vouchers Entry' },
    { key: 'D', desc: 'Day Book' },
    { key: 'B', desc: 'Balance Sheet' },
    { key: 'P', desc: 'Profit & Loss A/c' },
    { key: 'T', desc: 'Trial Balance' },
    { key: 'S', desc: 'Stock Summary' },
    { key: 'G', desc: 'GST Summary' },
    { key: 'U', desc: 'Utilities / Tally XML' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col text-slate-100">
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Keyboard className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              TallyPrime Muscle-Memory Keyboard Shortcuts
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
          {/* Function keys */}
          <div>
            <h3 className="font-mono font-bold uppercase text-[#F7B500] border-b border-[#2C4F76] pb-1 mb-2">
              Function Ribbon Keys (F2 - F11)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {functionKeys.map((item) => (
                <div key={item.key} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#153457] text-[#F7B500] font-mono font-bold px-2 py-0.5 rounded border border-[#2C4F76]">
                    {item.key}
                  </kbd>
                  <span className="text-slate-300 ml-2 text-right">{item.desc}</span>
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
                <div key={item.key} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#153457] text-emerald-400 font-mono font-bold px-2 py-0.5 rounded border border-[#2C4F76]">
                    {item.key}
                  </kbd>
                  <span className="text-slate-300 ml-2 text-right">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Gateway Hotkeys */}
          <div>
            <h3 className="font-mono font-bold uppercase text-amber-300 border-b border-[#2C4F76] pb-1 mb-2">
              Gateway of LekhaPro Letter Hotkeys (Press anytime on dashboard)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {gatewayLetters.map((item) => (
                <div key={item.key} className="flex items-center justify-between bg-[#0B1A2C] p-2 rounded border border-[#203F64]">
                  <kbd className="bg-[#F7B500] text-slate-950 font-mono font-extrabold px-2 py-0.5 rounded">
                    {item.key}
                  </kbd>
                  <span className="text-slate-300 ml-2 truncate">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[#0B1E32] px-4 py-2 border-t border-[#1C3E60] text-center font-mono text-[11px] text-slate-400">
          Press <span className="text-amber-400 font-bold">Esc</span> to dismiss cheatsheet
        </div>
      </div>
    </div>
  );
};
