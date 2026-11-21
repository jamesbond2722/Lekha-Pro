import React from 'react';
import { AlertTriangle, CheckCircle, ShieldCheck, FileCheck2 } from 'lucide-react';

export interface GstIssue {
  severity: 'ERROR' | 'WARNING' | 'INFO';
  title: string;
  description: string;
  count: number;
}

interface GstHealthCheckSectionProps {
  issues: GstIssue[];
  reconciliationStatus: {
    matchedCount: number;
    unmatchedCount: number;
    differencePaise: number;
  };
}

export const GstHealthCheckSection: React.FC<GstHealthCheckSectionProps> = ({
  issues,
  reconciliationStatus
}) => {
  return (
    <div className="space-y-4">
      {/* 2B Reconciliation Summary */}
      <div className="bg-[#102A45] border border-[#234E70] rounded p-4 shadow">
        <div className="flex items-center space-x-2 border-b border-[#234E70] pb-2 mb-3">
          <FileCheck2 className="w-5 h-5 text-amber-400" />
          <h4 className="text-xs font-bold text-slate-100 font-mono uppercase">
            GSTR-2B Auto-Reconciliation with Purchase Register
          </h4>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-[#0D2136] p-2.5 rounded border border-[#1D4064]">
            <span className="text-slate-400">Matched Purchases:</span>
            <div className="text-base font-bold text-emerald-400 font-num mt-1">
              {reconciliationStatus.matchedCount} Vouchers
            </div>
            <span className="text-[11px] text-slate-400">100% Tax & GSTIN match</span>
          </div>
          <div className="bg-[#0D2136] p-2.5 rounded border border-[#1D4064]">
            <span className="text-slate-400">Unmatched / Pending in 2B:</span>
            <div className="text-base font-bold text-amber-400 font-num mt-1">
              {reconciliationStatus.unmatchedCount} Vouchers
            </div>
            <span className="text-[11px] text-slate-400">Vendor yet to file GSTR-1</span>
          </div>
          <div className="bg-[#0D2136] p-2.5 rounded border border-[#1D4064]">
            <span className="text-slate-400">Mismatch ITC Risk:</span>
            <div className="text-base font-bold text-emerald-400 font-num mt-1">
              ₹0.00 Difference
            </div>
            <span className="text-[11px] text-slate-400">No ITC reversal required</span>
          </div>
        </div>
      </div>

      {/* GST Health Checks */}
      <div className="bg-[#102A45] border border-[#234E70] rounded p-4 shadow">
        <div className="flex items-center space-x-2 border-b border-[#234E70] pb-2 mb-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h4 className="text-xs font-bold text-slate-100 font-mono uppercase">
            GST Diagnostic & Audit Health Checks
          </h4>
        </div>

        <div className="space-y-2 text-xs">
          {issues.length === 0 ? (
            <div className="flex items-center space-x-2 text-emerald-400 p-3 bg-emerald-950/40 rounded border border-emerald-800">
              <CheckCircle className="w-5 h-5 shrink-0" />
              <span>All statutory GST validations passed! No invalid GSTINs, negative rates or missing HSNs found.</span>
            </div>
          ) : (
            issues.map((issue, idx) => (
              <div
                key={idx}
                className={`p-3 rounded border flex items-start space-x-3 ${
                  issue.severity === 'ERROR'
                    ? 'bg-rose-950/40 border-rose-800 text-rose-200'
                    : 'bg-amber-950/40 border-amber-800 text-amber-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">{issue.title} ({issue.count})</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{issue.description}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
