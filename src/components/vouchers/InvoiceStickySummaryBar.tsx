import React, { useMemo } from 'react';
import { formatPaise, formatQty, parseQty } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import { buildChargeGstSplit } from './voucherTaxRecalculator';
import { computeVoucherDiscountAndTotals } from './tradeDiscountEngine';
import type { VoucherFormReturn } from './useVoucherForm';

interface InvoiceStickySummaryBarProps {
  form: VoucherFormReturn;
}

export const InvoiceStickySummaryBar: React.FC<InvoiceStickySummaryBarProps> = ({ form }) => {
  const { tr, tm } = useTranslation();
  const {
    activeType,
    stockEntries = [],
    charges = [],
    isInterState,
    isReverseCharge,
    roundOffPaise = 0,
    importedTaxSummary
  } = form;

  const summary = useMemo(() => {
    const qtyByUnit = new Map<string, number>();
    let itemsSubtotalPaise = 0;
    let rowCgstPaise = 0;
    let rowSgstPaise = 0;
    let rowIgstPaise = 0;

    for (const se of stockEntries) {
      const qMilli = typeof se.qtyMilli === 'number' ? se.qtyMilli : parseQty(se.qty || 0);
      if (qMilli > 0 && se.itemId) {
        const unit = ((se.unitSymbol || 'PCS').trim() || 'PCS').toUpperCase();
        qtyByUnit.set(unit, (qtyByUnit.get(unit) || 0) + qMilli);
      }
      itemsSubtotalPaise += se.amountPaise || 0;
      rowCgstPaise += se.cgstPaise || 0;
      rowSgstPaise += se.sgstPaise || 0;
      rowIgstPaise += se.igstPaise || 0;
    }

    const qtyDisplay =
      qtyByUnit.size > 0
        ? Array.from(qtyByUnit.entries())
            .map(([unit, milli]) => `${formatQty(milli, 2)} ${unit}`)
            .join(' + ')
        : '0.00 PCS';

    const preTaxBillDiscPaise = charges
      .filter((c) => c.discountMode === 'pre_tax_trade')
      .reduce((s, c) => s + Math.abs(c.amountPaise || 0), 0);
    const otherCharges = charges.filter((c) => c.discountMode !== 'pre_tax_trade');
    if (preTaxBillDiscPaise > 0 && stockEntries.length > 0) {
      const bd = computeVoucherDiscountAndTotals({
        voucherSide: activeType === 'Purchase' || activeType === 'Debit Note' ? 'purchase' : 'sales',
        isInterstate: isInterState,
        lines: stockEntries.map((se, i) => ({ lineId: se.id || String(i), grossAmountPaise: se.amountPaise || 0, gstRatePercent: se.gstRatePercent || 0 })),
        billTradeDiscountPaise: preTaxBillDiscPaise,
      });
      itemsSubtotalPaise = bd.taxableTotalPaise;
      rowCgstPaise = bd.cgstTotalPaise;
      rowSgstPaise = bd.sgstTotalPaise;
      rowIgstPaise = bd.igstTotalPaise;
    }
    const chgSplit = buildChargeGstSplit(otherCharges, isInterState);
    const hasRowTaxes = rowCgstPaise + rowSgstPaise + rowIgstPaise > 0;
    const isPurchaseRcm = activeType === 'Purchase' && Boolean(isReverseCharge);

    const importedTaxLines = !hasRowTaxes && importedTaxSummary
      ? importedTaxSummary.taxLines.filter((l) => l.kind !== 'roundoff')
      : [];

    const cgstPaise = hasRowTaxes || charges.length > 0 ? Math.max(0, rowCgstPaise + chgSplit.cgst) : 0;
    const sgstPaise = hasRowTaxes || charges.length > 0 ? Math.max(0, rowSgstPaise + chgSplit.sgst) : 0;
    const igstPaise = hasRowTaxes || charges.length > 0 ? Math.max(0, rowIgstPaise + chgSplit.igst) : 0;

    const taxTotalPaise = importedTaxLines.length > 0
      ? importedTaxSummary?.taxTotalPaise || 0
      : isPurchaseRcm
        ? 0
        : cgstPaise + sgstPaise + igstPaise;

    const effectiveRoundOffPaise =
      roundOffPaise !== 0 ? roundOffPaise : importedTaxSummary?.roundOffSignedPaise || 0;

    const netTotalPaise = Math.max(
      0,
      itemsSubtotalPaise + chgSplit.total + taxTotalPaise + effectiveRoundOffPaise
    );

    return {
      itemCount: stockEntries.length,
      qtyDisplay,
      itemsSubtotalPaise,
      chargesTotalPaise: chgSplit.total,
      importedTaxLines,
      cgstPaise,
      sgstPaise,
      igstPaise,
      effectiveRoundOffPaise,
      netTotalPaise
    };
  }, [
    activeType,
    stockEntries,
    charges,
    isInterState,
    isReverseCharge,
    roundOffPaise,
    importedTaxSummary
  ]);

  if (
    summary.itemCount === 0 &&
    summary.chargesTotalPaise === 0 &&
    summary.cgstPaise + summary.sgstPaise + summary.igstPaise === 0
  ) {
    return null;
  }

  return (
    <div
      data-testid="invoice-sticky-summary-bar"
      className="px-3 py-1.5 border-t border-line bg-surface-subtle/90 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 font-sans"
    >
      <div className="flex flex-wrap items-center gap-3">
        {summary.itemCount > 0 ? (
          <>
            <span className="text-fg-secondary" data-testid="sticky-summary-items">
              {tr('Items')}: <strong className="text-fg tabular-nums">{summary.itemCount}</strong>
            </span>
            <span className="text-fg-secondary">
              {tr('Total Qty')}:{' '}
              <strong data-testid="sticky-summary-qty" className="text-fg font-mono tabular-nums">
                {summary.qtyDisplay}
              </strong>
            </span>
          </>
        ) : (
          <span className="text-fg-secondary font-medium">{tr('Service / Direct Charges Invoice')}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
        <span className="text-fg-secondary">
          {tr('Taxable')}:{' '}
          <strong data-testid="sticky-summary-taxable" className="text-fg font-mono">
            {formatPaise(summary.itemCount > 0 ? summary.itemsSubtotalPaise : summary.chargesTotalPaise)}
          </strong>
        </span>

        {summary.itemCount > 0 && summary.chargesTotalPaise !== 0 && (
          <span className="text-fg-secondary">
            {tr('Charges')}:{' '}
            <strong className="text-fg font-mono">{formatPaise(summary.chargesTotalPaise)}</strong>
          </span>
        )}

        {summary.importedTaxLines.length > 0 ? (
          summary.importedTaxLines.map((line, idx) => (
            <span key={`${line.ledgerId}_${idx}`} className="text-fg-secondary">
              {tm(line.ledgerName)}:{' '}
              <strong className="text-success font-mono">{formatPaise(line.amountPaise)}</strong>
            </span>
          ))
        ) : isInterState ? (
          <span className="text-fg-secondary">
            {tr('IGST')}:{' '}
            <strong className="text-accent font-mono">{formatPaise(summary.igstPaise)}</strong>
          </span>
        ) : (
          <>
            <span className="text-fg-secondary">
              {tr('CGST')}:{' '}
              <strong className="text-success font-mono">{formatPaise(summary.cgstPaise)}</strong>
            </span>
            <span className="text-fg-secondary">
              {tr('SGST')}:{' '}
              <strong className="text-success font-mono">{formatPaise(summary.sgstPaise)}</strong>
            </span>
          </>
        )}

        {summary.effectiveRoundOffPaise !== 0 && (
          <span className="text-fg-secondary">
            {tr('Round Off')}:{' '}
            <strong
              data-testid="sticky-summary-roundoff"
              className={`font-mono ${summary.effectiveRoundOffPaise > 0 ? 'text-success' : 'text-warning'}`}
            >
              {summary.effectiveRoundOffPaise > 0
                ? `+${formatPaise(summary.effectiveRoundOffPaise)}`
                : formatPaise(summary.effectiveRoundOffPaise)}
            </strong>
          </span>
        )}

        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-accent-soft border border-accent/40 text-accent font-semibold">
          <span>{tr('Net Total')}:</span>
          <strong data-testid="sticky-summary-net" className="font-mono text-fg">
            {formatPaise(summary.netTotalPaise)}
          </strong>
        </span>
      </div>
    </div>
  );
};
