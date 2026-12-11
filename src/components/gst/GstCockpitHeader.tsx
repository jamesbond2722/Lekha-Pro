import React from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import {
  buildAttentionList,
  buildJourney,
  type CockpitFacts,
  type JourneyStep,
} from './gstCockpitEngine';

interface GstCockpitHeaderProps {
  facts: CockpitFacts;
  onNavigateTab: (tab: JourneyStep['targetTab']) => void;
  onMarkFiled?: (which: 'gstr1' | 'gstr3b') => void;
}

export const GstCockpitHeader: React.FC<GstCockpitHeaderProps> = ({
  facts,
  onNavigateTab,
  onMarkFiled,
}) => {
  if (!facts.isRegistered) return null;
  const { steps, nextStep } = buildJourney(facts);
  const attention = buildAttentionList(facts);

  return (
    <div className="space-y-3">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <div className="bg-surface border border-line rounded-xl p-2.5">
          <div className="text-fg-muted">Output Tax</div>
          <div className="text-base font-bold text-fg tabular-nums mt-0.5">{formatPaise(facts.outputTaxPaise)}</div>
        </div>
        <div className="bg-surface border border-line rounded-xl p-2.5">
          <div className="text-fg-muted">Eligible ITC</div>
          <div className="text-base font-bold text-success tabular-nums mt-0.5">{formatPaise(facts.eligibleItcPaise)}</div>
        </div>
        <div className="bg-surface border border-line rounded-xl p-2.5">
          <div className="text-fg-muted">ITC at Risk (2B)</div>
          <div className={`text-base font-bold tabular-nums mt-0.5 ${facts.itcAtRiskPaise > 0 ? 'text-warning' : 'text-fg'}`}>
            {formatPaise(facts.itcAtRiskPaise)}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-xl p-2.5">
          <div className="text-fg-muted">Net Cash Payable</div>
          <div className="text-base font-bold text-accent tabular-nums mt-0.5">{formatPaise(facts.netCashPayablePaise)}</div>
        </div>
        <div className="bg-surface border border-line rounded-xl p-2.5">
          <div className="text-fg-muted">3B Due Date</div>
          <div className="text-sm font-bold text-fg mt-0.5">{facts.dueDateDisplay}</div>
          {onMarkFiled && !facts.gstr3bFiled && (
            <button
              type="button"
              onClick={() => onMarkFiled('gstr3b')}
              className="mt-1 text-[11px] text-accent hover:underline font-medium"
            >
              Mark 3B as filed
            </button>
          )}
        </div>
      </div>

      {/* Month Journey Stepper */}
      <div className="bg-surface border border-line rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-fg">This Month&apos;s GST Journey</span>
          {nextStep && (
            <button
              type="button"
              onClick={() => onNavigateTab(nextStep.targetTab)}
              className="px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-semibold inline-flex items-center gap-1"
            >
              <span>Next: {nextStep.title}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 text-xs">
          {steps.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onNavigateTab(st.targetTab)}
              className="p-2 rounded-lg border border-line bg-app hover:border-accent text-left transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-fg-muted">STEP {st.stepNo}</span>
                {st.status === 'done' && <CheckCircle2 className="w-3.5 h-3.5 text-success" />}
                {st.status === 'attention' && <AlertTriangle className="w-3.5 h-3.5 text-warning" />}
                {st.status === 'waiting' && <Clock className="w-3.5 h-3.5 text-fg-muted" />}
              </div>
              <div className="font-semibold text-fg truncate mt-0.5">{st.title}</div>
              <div className="text-[11px] text-fg-muted truncate">{st.countText}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Ranked Needs Your Attention List */}
      {attention.length > 0 && (
        <div className="bg-surface border border-line rounded-xl p-3 space-y-1.5 text-xs">
          <div className="font-bold text-fg">Needs Your Attention ({attention.length})</div>
          <div className="divide-y divide-line">
            {attention.map((item) => (
              <div key={item.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-fg">{item.sentence}</span>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-warning tabular-nums">{formatPaise(item.impactPaise)}</span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(item.targetTab)}
                    className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold"
                  >
                    {item.actionLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
