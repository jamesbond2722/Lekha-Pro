import React from 'react';
import { CheckCircle2, ShieldCheck, Layers } from 'lucide-react';

export const DashboardTrustCards: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Card 1: Books Health */}
      <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-3 rounded-xl bg-emerald-950/80 text-emerald-400 border border-emerald-800 shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div>
          <div className="text-xs font-bold text-white">Books 100% Balanced</div>
          <div className="text-[11px] text-slate-300 mt-0.5">
            Strict double-entry ensures every debit has an equal credit.
          </div>
        </div>
      </div>

      {/* Card 2: Offline Peace of Mind */}
      <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-3 rounded-xl bg-sky-950/80 text-sky-400 border border-sky-800 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <div className="text-xs font-bold text-white">100% Local & Private</div>
          <div className="text-[11px] text-slate-300 mt-0.5">
            All company data stays securely on your PC with 1-click backup.
          </div>
        </div>
      </div>

      {/* Card 3: GST Compliant */}
      <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-4 flex items-center space-x-3.5">
        <div className="p-3 rounded-xl bg-purple-950/80 text-purple-400 border border-purple-800 shrink-0">
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <div className="text-xs font-bold text-white">GST Ready for India</div>
          <div className="text-[11px] text-slate-300 mt-0.5">
            Auto CGST/SGST/IGST tax splits and TallyPrime XML export.
          </div>
        </div>
      </div>
    </div>
  );
};
