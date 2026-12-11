import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useVoucherForm } from './useVoucherForm';
import { VoucherHeader } from './VoucherHeader';
import { VoucherStockGrid } from './VoucherStockGrid';
import { VoucherVisualGrid } from './VoucherVisualGrid';
import { VoucherSimpleEntryGrid, supportsSimpleSingleEntry } from './VoucherSimpleEntryGrid';
import { VoucherLedgerGrid } from './VoucherLedgerGrid';
import { StockJournalGrid } from './StockJournalGrid';
import { InvoiceChargesSection } from './InvoiceChargesSection';
import { VoucherDispatchSection } from './VoucherDispatchSection';
import { VoucherFooter } from './VoucherFooter';
import { MultiCurrencyBar } from './MultiCurrencyBar';
import { VoucherTdsPanel } from './VoucherTdsPanel';
import { ImportedTaxBreakdownBanner } from './ImportedTaxBreakdownBanner';
import { InvoiceStickySummaryBar } from './InvoiceStickySummaryBar';
import { UniversalAccountingEntriesSection } from './UniversalAccountingEntriesSection';
import { VoucherDrCrPreviewStrip } from './VoucherDrCrPreviewStrip';
import { ReadOnlyVoucherView } from './ReadOnlyVoucherView';
import { VoucherViewHeader } from './VoucherViewHeader';
import { VoucherViewModals } from './VoucherViewModals';
import { DraftRecoveryBanner } from './DraftRecoveryBanner';
import { useDraftRecovery } from '../../hooks/useDraftRecovery';
import { evaluatePurchaseVoucherItc, suggestLedgerItcNature } from '../../../electron/engine/gst/purchaseItcCheckEngine';
import { useShortcut } from '../../shortcuts/useShortcut';
import { resolveAdjacentVoucher } from './voucherFlipHelper';

export const VoucherView: React.FC = () => {
  const { voucherDraft, forceCloseVoucherTab, currentDate, setPrintVoucher, setPrintMode, openTab } = useApp();
  const form = useVoucherForm();
  const { activeType, isVisualMode } = form;
  const activeExistingVoucher = form.editingVoucherId
    ? form.vouchers?.find((v) => v.id === form.editingVoucherId)
    : undefined;

  React.useEffect(() => {
    const onPrintVoucher = (e: Event) => {
      if (!activeExistingVoucher) return;
      e.preventDefault();
      setPrintMode('taxInvoice');
      setPrintVoucher(activeExistingVoucher);
    };
    window.addEventListener('lekhapro_print_current_voucher', onPrintVoucher);
    return () => window.removeEventListener('lekhapro_print_current_voucher', onPrintVoucher);
  }, [activeExistingVoucher, setPrintMode, setPrintVoucher]);

  const flipVoucher = (direction: 'prev' | 'next') => {
    if (voucherDraft.draft.isDirty) return;
    const res = resolveAdjacentVoucher(form.vouchers || [], activeType, form.editingVoucherId, direction);
    if (res.kind === 'voucher') {
      voucherDraft.initDraft(res.voucher.voucherType, res.voucher, currentDate);
    } else if (res.kind === 'new') {
      voucherDraft.resetDraft(activeType, currentDate);
    }
  };

  useShortcut({
    scope: 'voucher',
    handlers: {
      voucher_prev: () => flipVoucher('prev'),
      voucher_next: () => flipVoucher('next')
    }
  });

  const [billModalIdx, setBillModalIdx] = useState<number | null>(null);
  const [ccModalIdx, setCcModalIdx] = useState<number | null>(null);
  const [isRecurringOpen, setIsRecurringOpen] = useState(false);
  const [itcDialogOpen, setItcDialogOpen] = useState(false);
  const [capGoodsDialogOpen, setCapGoodsDialogOpen] = useState(false);

  const partyLedger = form.ledgers?.find((l) => l.id === form.partyLedgerId);
  const partyName = partyLedger?.name || activeExistingVoucher?.partyName;

  const recovery = useDraftRecovery({
    companyId: form.activeCompany?.id,
    isDirty: Boolean(voucherDraft.draft.isDirty),
    isDisplayMode: Boolean(form.isDisplayMode),
    editingVoucherId: form.editingVoucherId,
    voucherType: activeType,
    partyName: partyName || '',
    totalPaise: Math.max(form.validation.totalDrPaise || 0, form.validation.totalCrPaise || 0),
    draftPayload: voucherDraft.draft as unknown as Record<string, unknown>,
    onRestorePayload: (payload) => voucherDraft.updateDraft(payload as any)
  });

  const purchaseItcEval = useMemo(() => {
    if (activeType !== 'Purchase' || form.isDisplayMode) return null;
    const gstScheme = form.activeCompany?.gstin ? 'REGULAR' : 'UNREGISTERED';
    const totalGst = (form.stockEntries || []).reduce((s, se) => s + (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0), 0);
    if (totalGst <= 0) return null;
    const revLed = form.ledgers?.find((l) => l.id === form.salesLedgerId);
    const nature = revLed ? suggestLedgerItcNature(revLed.name, revLed.groupName || '') : 'eligible_inputs';
    return evaluatePurchaseVoucherItc({
      companyGstScheme: gstScheme,
      partyLedgerId: form.partyLedgerId || 'party',
      supplierRegistrationStatus: partyLedger?.gstin ? 'registered' : 'unregistered',
      supplierGstin: partyLedger?.gstin || null,
      isRcm: Boolean(form.isReverseCharge),
      lines: [{
        lineNo: 1,
        ledgerId: revLed?.id || 'purchase',
        ledgerName: revLed?.name || 'Purchase Account',
        isFixedAssetGroup: nature === 'eligible_capital_goods',
        ledgerItcNature: nature,
        taxablePaise: (form.stockEntries || []).reduce((s, se) => s + (se.amountPaise || 0), 0),
        gst: {
          igstPaise: (form.stockEntries || []).reduce((s, se) => s + (se.igstPaise || 0), 0),
          cgstPaise: (form.stockEntries || []).reduce((s, se) => s + (se.cgstPaise || 0), 0),
          sgstPaise: (form.stockEntries || []).reduce((s, se) => s + (se.sgstPaise || 0), 0),
          cessPaise: 0
        }
      }]
    });
  }, [activeType, form.isDisplayMode, form.activeCompany?.gstin, form.ledgers, form.partyLedgerId, form.salesLedgerId, form.stockEntries, form.isReverseCharge, partyLedger]);

  const isStockVoucher = [
    'Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Delivery Note', 'Receipt Note',
    'Rejections In', 'Rejections Out', 'Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice'
  ].includes(activeType);
  const isTransferVoucher = activeType === 'Stock Journal' || activeType === 'Physical Stock';
  const billRefsCount = (form.billReferences || []).length;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app overflow-hidden text-fg">
      <div className="flex-1 min-h-0 flex flex-col m-2 bg-surface border border-line rounded-lg overflow-hidden">
        <DraftRecoveryBanner
          snapshot={recovery.pendingDraft}
          onRestore={recovery.restorePendingDraft}
          onDiscard={() => void recovery.discardPendingDraft()}
        />

        {/* Phase P5: Hide editable VoucherHeader in Read-Only Display mode to eliminate duplicate headers */}
        {form.isDisplayMode ? (
          <VoucherViewHeader
            canPrint={Boolean(activeExistingVoucher)}
            onPrint={() => {
              if (!activeExistingVoucher) return;
              setPrintMode('taxInvoice');
              setPrintVoucher(activeExistingVoucher);
            }}
            onAlter={() => form.setDisplayMode?.(false)}
            onPrevVoucher={() => flipVoucher('prev')}
            onNextVoucher={() => flipVoucher('next')}
          />
        ) : (
          <VoucherHeader form={form} />
        )}

        <div id="voucher-body-area" className="flex-1 min-h-0 overflow-y-auto scroll-pt-10 scroll-pb-16 p-3 pb-8 space-y-2.5">
          {form.isDisplayMode ? (
            <ReadOnlyVoucherView
              onOpenAuditTrail={openTab ? () => openTab('editLog', 'Audit Trail') : undefined}
              voucher={{
                voucherType: activeType,
                voucherNumber: form.voucherNumber,
                voucherDate: form.voucherDate,
                referenceNo: form.referenceNo,
                partyName,
                partyGstin: partyLedger?.gstin || undefined,
                placeOfSupply: (form as any).placeOfSupply || partyLedger?.state || undefined,
                narration: form.narration,
                isCancelled: activeExistingVoucher?.isCancelled,
                ewayBillNo: activeExistingVoucher?.ewayBillNo,
                ewayBillDate: activeExistingVoucher?.ewayBillDate,
                ewayValidUpto: activeExistingVoucher?.ewayValidUpto,
                roundOffPaise: form.roundOffPaise || 0,
                billStatusLabel: billRefsCount > 0 ? `${billRefsCount} Bill Ref(s) Linked` : undefined,
                isSettled: billRefsCount > 0,
                charges: (form.charges || []).map((c: any) => ({
                  label: c.ledgerName || c.label || 'Additional Charge',
                  amountPaise: c.amountPaise || 0
                })),
                entries: (form.entries || []).map((e) => ({
                  id: e.id,
                  ledgerId: e.ledgerId,
                  ledgerName: e.ledgerName || form.ledgers?.find((l) => l.id === e.ledgerId)?.name || e.ledgerId,
                  type: e.type,
                  amountPaise: e.amountPaise
                })),
                stockEntries: (form.stockEntries || []).map((se) => ({
                  id: se.id,
                  itemName: se.itemName || form.stockItems?.find((i) => i.id === se.itemId)?.name || se.itemId,
                  hsnCode: se.hsnCode,
                  qtyMilli: se.qtyMilli ?? Math.round((se.qty || 0) * 1000),
                  unit: se.unitSymbol,
                  ratePaise: se.ratePaise,
                  discountPaise: se.discountPaise,
                  gstRatePercent: se.gstRatePercent,
                  cgstPaise: se.cgstPaise,
                  sgstPaise: se.sgstPaise,
                  igstPaise: se.igstPaise,
                  amountPaise: se.amountPaise
                }))
              }}
            />
          ) : (
            <div className="min-w-0 space-y-2.5">
              {isTransferVoucher ? (
                <StockJournalGrid form={form} />
              ) : isStockVoucher ? (
                <>
                  <VoucherStockGrid
                    form={form}
                    onOpenBillModal={(idx) => setBillModalIdx(idx >= 0 ? idx : 0)}
                    onOpenCostCentreModal={(idx) => setCcModalIdx(idx >= 0 ? idx : 1)}
                  />
                  <ImportedTaxBreakdownBanner form={form} />
                  <InvoiceChargesSection
                    ledgers={form.ledgers || []}
                    charges={form.charges || []}
                    subtotalPaise={(form.stockEntries || []).reduce((s, se) => s + (se.amountPaise || 0), 0)}
                    voucherType={activeType}
                    onChangeCharges={form.setCharges}
                    roundOffMethod={form.roundOffMethod || 'none'}
                    onChangeRoundOffMethod={form.setRoundOffMethod}
                    roundOffLedgerId={form.roundOffLedgerId || ''}
                    onChangeRoundOffLedgerId={form.setRoundOffLedgerId}
                    roundOffPaise={form.roundOffPaise || 0}
                    openMasterModal={form.openMasterModal}
                    isDisplayMode={false}
                  />
                  <UniversalAccountingEntriesSection
                    form={form}
                    onOpenBillModal={(idx) => setBillModalIdx(idx)}
                    onOpenCostCentreModal={(idx) => setCcModalIdx(idx)}
                  />
                  <VoucherDrCrPreviewStrip voucherType={activeType} entries={form.entries || []} ledgers={form.ledgers || []} />
                  <VoucherDispatchSection form={form} />
                </>
              ) : !isVisualMode ? (
                <VoucherLedgerGrid form={form} onOpenBillModal={(idx) => setBillModalIdx(idx)} onOpenCostCentreModal={(idx) => setCcModalIdx(idx)} />
              ) : supportsSimpleSingleEntry(activeType, form.entries || []) ? (
                <VoucherSimpleEntryGrid form={form} onOpenBillModal={(idx) => setBillModalIdx(idx)} onOpenCostCentreModal={(idx) => setCcModalIdx(idx)} />
              ) : (
                <VoucherVisualGrid form={form} onOpenBillModal={(idx) => setBillModalIdx(idx)} onOpenCostCentreModal={(idx) => setCcModalIdx(idx)} />
              )}

              <VoucherTdsPanel form={form} />
              <VoucherFooter form={form} showActionBar={false} />
              <MultiCurrencyBar form={form} />
            </div>
          )}
        </div>

        {isStockVoucher && !form.isDisplayMode && <InvoiceStickySummaryBar form={form} />}

        {!form.isDisplayMode && (
          <div className="px-3 py-1.5 border-t border-line bg-surface shrink-0">
            <VoucherFooter form={form} showNarration={false} onOpenRecurring={() => setIsRecurringOpen(true)} />
          </div>
        )}
      </div>

      <VoucherViewModals
        form={form}
        voucherDraft={voucherDraft}
        currentDate={currentDate}
        forceCloseVoucherTab={forceCloseVoucherTab}
        setPrintMode={setPrintMode}
        setPrintVoucher={setPrintVoucher}
        billModalIdx={billModalIdx}
        setBillModalIdx={setBillModalIdx}
        ccModalIdx={ccModalIdx}
        setCcModalIdx={setCcModalIdx}
        isRecurringOpen={isRecurringOpen}
        setIsRecurringOpen={setIsRecurringOpen}
        purchaseItcEval={purchaseItcEval}
        itcDialogOpen={itcDialogOpen}
        setItcDialogOpen={setItcDialogOpen}
        capGoodsDialogOpen={capGoodsDialogOpen}
        setCapGoodsDialogOpen={setCapGoodsDialogOpen}
      />
    </div>
  );
};
