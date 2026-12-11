import React from 'react';
import { Calculator, Percent, CheckCircle2, X, AlertTriangle } from 'lucide-react';
import { VoucherFormReturn } from './useVoucherForm';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import { sectionLabel } from '../../shared/tdsTcsCatalog';
import { useTdsTcsPanel } from './useTdsTcsPanel';

export const VoucherTdsPanel: React.FC<{ form: VoucherFormReturn }> = ({ form }) => {
  const { tr } = useTranslation();
  const p = useTdsTcsPanel(form);

  if (!p.isVisible) return null;

  const showGuardDot = Boolean(p.targetPartyId && p.basePaise > 0 && p.applicability.applicable && !p.tdsDeduction);

  return (
    <div className="bg-surface rounded-lg border border-line px-3 py-1.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => p.setExpanded(!p.expanded)}
          className="flex items-center gap-1.5 font-semibold text-fg-secondary hover:text-accent transition text-[11px]"
        >
          <Percent className="w-3 h-3 text-accent" />
          <span>{p.isTcsVoucher ? tr('TCS Collection (u/s 206C / Sec 394)') : tr('TDS Deduction (1961 Act & 2025 Act Sec 393)')}</span>
          {showGuardDot && (
            <span className="inline-flex items-center gap-1 text-warning font-semibold ml-1">
              <span className="w-2 h-2 rounded-full bg-warning inline-block" />
              <span>{p.applicability.reasonCode === 'NO_PAN_HIGHER_RATE' ? tr('No valid PAN: higher rate applies') : tr(`${p.kind} applies`)}</span>
            </span>
          )}
        </button>

        {p.tdsDeduction && p.tdsDeduction.tdsPaise > 0 && (
          <div className="flex items-center gap-2 text-success font-semibold tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              Applied {p.tdsDeduction.sectionCode}: {formatPaise(p.tdsDeduction.tdsPaise)} ({(p.tdsDeduction.rateBp / 100).toFixed(2)}%)
            </span>
            <button type="button" tabIndex={-1} onClick={p.handleClear} className="text-danger hover:underline ml-1" title={`Remove ${p.kind}`}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {p.expanded && (
        <div className="mt-2.5 pt-2.5 border-t border-line space-y-2.5">
          {p.isTcsVoucher && !p.sectionCode && (
            <p className="text-[11px] text-fg-muted">
              {tr('TCS: not applicable unless you sell scrap, timber, alcohol or motor vehicles.')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={`${p.kind} Section`}
              value={p.sectionCode}
              onChange={(e) => p.setSectionCode(e.target.value)}
              className="bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
            >
              {p.isTcsVoucher && <option value="">{tr('None (No TCS)')}</option>}
              {p.availableSections.map(({ def }) => (
                <option key={def.code} value={def.code}>
                  {sectionLabel(def, p.voucherDate)}
                </option>
              ))}
            </select>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => void p.handleCalculate()}
              className="px-3 py-1.5 rounded-lg bg-accent-soft border border-accent/40 text-accent font-semibold inline-flex items-center gap-1 hover:bg-app transition"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{tr(`Calculate ${p.kind} on`)} {formatPaise(p.basePaise)}</span>
            </button>
            {p.calcResult && p.calcResult.tdsPaise > 0 && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => void p.handleApply()}
                className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg font-semibold hover:opacity-95 transition"
              >
                {tr(p.isTcsVoucher ? 'Collect' : 'Deduct')} {formatPaise(p.calcResult.tdsPaise)} {p.kind}
              </button>
            )}
          </div>
          {p.targetPartyId && p.basePaise > 0 && p.sectionCode && (
            <div
              className={`p-2 rounded border flex items-center gap-1.5 text-[11px] font-medium ${
                p.applicability.applicable
                  ? 'bg-warning/10 border-warning/40 text-warning'
                  : 'bg-surface-subtle border-line text-fg-secondary'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{p.applicability.message}</span>
            </div>
          )}
          {p.calcError && <div className="text-danger">{p.calcError}</div>}
          {p.calcResult && (
            <div className="p-2.5 rounded-lg bg-surface-subtle border border-line text-fg-secondary flex flex-wrap justify-between gap-2 tabular-nums">
              <span>{p.calcResult.reason}</span>
              <strong className={p.calcResult.tdsPaise > 0 ? 'text-accent' : 'text-fg-muted'}>
                Rate: {(p.calcResult.rateBp / 100).toFixed(2)}% • {p.kind}: {formatPaise(p.calcResult.tdsPaise)}
              </strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
