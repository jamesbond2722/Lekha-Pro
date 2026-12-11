import React, { useState } from 'react';
import { Building2, CheckCircle2, Info } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { Button } from '../ui/Button';
import { formatPaise } from '../../utils/formatters';

export type CapitalGoodsGstChoice = 'take_itc' | 'capitalise_gst';

export interface CapitalGoodsChoiceDialogProps {
  isOpen: boolean;
  assetLedgerName: string;
  taxableCostPaise: number;
  gstAmountPaise: number;
  itBlockRateBp: number;
  defaultChoice?: CapitalGoodsGstChoice;
  onConfirmChoice: (choice: CapitalGoodsGstChoice) => void;
  onCancel: () => void;
}

/**
 * Phase 6A Capital Goods GST Choice Dialog (N10 / G3):
 * Offered when purchasing eligible capital goods so the accountant can choose
 * between:
 *   A. Take ITC (asset cost = taxable value; depreciation excludes GST u/s 16(3))
 *   B. Capitalise the GST (asset cost = taxable + GST; depreciation on full cost)
 */
export const CapitalGoodsChoiceDialog: React.FC<CapitalGoodsChoiceDialogProps> = ({
  isOpen,
  assetLedgerName,
  taxableCostPaise,
  gstAmountPaise,
  itBlockRateBp,
  defaultChoice = 'take_itc',
  onConfirmChoice,
  onCancel,
}) => {
  const [choice, setChoice] = useState<CapitalGoodsGstChoice>(defaultChoice);

  React.useEffect(() => {
    if (isOpen) setChoice(defaultChoice);
  }, [isOpen, defaultChoice]);

  const capitalisedTotalPaise = taxableCostPaise + gstAmountPaise;
  const extraFirstYearDepPaise = Math.round((gstAmountPaise * Math.max(0, itBlockRateBp)) / 10000);
  const ratePctDisplay = (itBlockRateBp / 100).toFixed(2).replace(/\.00$/, '');

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onCancel}
      onConfirm={() => onConfirmChoice(choice)}
      ariaLabel="Capital Goods GST Treatment"
      maxWidthClass="max-w-2xl"
      header={
        <div className="px-4 py-3 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-bold text-fg">
            Capital Goods Purchase: Choose GST Treatment ({assetLedgerName})
          </h3>
        </div>
      }
      footer={
        <div className="px-4 py-2.5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" shortcut="Esc" onClick={onCancel}>
            Back
          </Button>
          <Button variant="primary" size="sm" shortcut="Enter" onClick={() => onConfirmChoice(choice)}>
            Confirm &amp; Continue
          </Button>
        </div>
      }
    >
      <div className="p-4 space-y-3 text-xs">
        <p className="text-fg-secondary">
          Under Section 16(3) of the CGST Act, you cannot claim both GST Input Tax Credit and
          Income-Tax depreciation on the GST component. Choose how to treat{' '}
          <strong className="text-fg lp-num">{formatPaise(gstAmountPaise)}</strong> of GST:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lp-num">
          <button
            type="button"
            onClick={() => setChoice('take_itc')}
            className={`p-3.5 rounded-lg border text-left transition space-y-2 ${
              choice === 'take_itc'
                ? 'bg-surface border-accent ring-2 ring-accent'
                : 'bg-app border-line hover:bg-surface-subtle'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-fg">Option A: Take ITC (Recommended)</span>
              {choice === 'take_itc' && <CheckCircle2 className="w-4 h-4 text-accent" />}
            </div>
            <div className="space-y-1 text-fg-secondary">
              <div>Asset Cost &amp; Depreciation Base: <strong className="text-fg">{formatPaise(taxableCostPaise)}</strong></div>
              <div>Immediate GST ITC Claimed: <strong className="text-success">{formatPaise(gstAmountPaise)}</strong></div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setChoice('capitalise_gst')}
            className={`p-3.5 rounded-lg border text-left transition space-y-2 ${
              choice === 'capitalise_gst'
                ? 'bg-surface border-accent ring-2 ring-accent'
                : 'bg-app border-line hover:bg-surface-subtle'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-fg">Option B: Capitalise the GST</span>
              {choice === 'capitalise_gst' && <CheckCircle2 className="w-4 h-4 text-accent" />}
            </div>
            <div className="space-y-1 text-fg-secondary">
              <div>Asset Cost &amp; Depreciation Base: <strong className="text-fg">{formatPaise(capitalisedTotalPaise)}</strong></div>
              <div>Extra Full-Year Dep (@ {ratePctDisplay}%): <strong className="text-accent">{formatPaise(extraFirstYearDepPaise)}</strong></div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-2xs text-fg-muted pt-1">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>
            This comparison shows pure arithmetic from your register rate; ask your CA before filing if unsure.
          </span>
        </div>
      </div>
    </ModalShell>
  );
};
