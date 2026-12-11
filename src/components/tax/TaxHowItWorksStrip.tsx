import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface TaxHowItWorksStripProps {
  activeTab: string;
  onJumpTab: (tab: 'tds' | 'returns') => void;
}

/**
 * Plain-English 3-step guide explaining how TDS works end-to-end for small business owners.
 */
export const TaxHowItWorksStrip: React.FC<TaxHowItWorksStripProps> = ({ activeTab, onJumpTab }) => {
  const { tr } = useTranslation();

  const steps: Array<{ num: string; title: string; desc: string; tab?: 'tds' | 'returns' }> = [
    {
      num: '1',
      title: 'Deduct on Voucher',
      desc: 'Turn on TDS in Purchase, Payment or Journal voucher.',
      tab: 'tds'
    },
    {
      num: '2',
      title: 'Pay Govt (Challan 281)',
      desc: 'Deposit by the 7th & record Challan # + BSR Code.',
      tab: 'tds'
    },
    {
      num: '3',
      title: 'File 26Q & Print 16A',
      desc: 'Download return file for your CA & print vendor certificate.',
      tab: 'returns'
    }
  ];

  return (
    <div className="bg-surface border border-line rounded-xl p-3 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
      {steps.map((step, i) => {
        const isCurrent = step.tab && activeTab === step.tab && (step.num !== '2' || activeTab === 'tds');
        return (
          <button
            key={step.num}
            type="button"
            onClick={() => step.tab && onJumpTab(step.tab)}
            className={`text-left p-2.5 rounded-lg border transition flex items-start gap-2.5 ${
              isCurrent
                ? 'bg-accent-soft/50 border-accent/40 text-fg'
                : 'bg-surface-subtle border-line text-fg-secondary hover:text-fg hover:border-accent/40'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-accent text-accent-fg font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
              {step.num}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-fg flex items-center gap-1">
                <span>{tr(step.title)}</span>
                {i < steps.length - 1 && <ArrowRight className="w-3 h-3 text-fg-muted hidden md:inline" />}
              </div>
              <div className="text-[11px] text-fg-muted mt-0.5 leading-snug">{tr(step.desc)}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
