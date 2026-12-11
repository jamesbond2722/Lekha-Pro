import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SearchableSelect } from '../common/SearchableSelect';
import { ledgerSearchText } from '../../shared/ledgerSearch';
import { VoucherFormReturn } from './useVoucherForm';
import { isBillWiseLedger } from './voucherExtrasHelpers';
import { fetchPriceLevels, resolveItemRate } from '../../services/voucherExtrasService';
import { Link2, Plus, Tag } from 'lucide-react';
import type { VoucherType } from '../../types';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import { computeLedgerClosingSigned } from './voucherCurBalance';
import { VoucherRevenueLedgerRow } from './VoucherRevenueLedgerRow';
import { useAlterMaster } from '../masters/useAlterMaster';

interface VoucherPartyCardProps {
  form: VoucherFormReturn;
  onOpenBillModal?: (entryIdx: number) => void;
  onOpenCostCentreModal?: (entryIdx: number) => void;
}

export const VoucherPartyCard: React.FC<VoucherPartyCardProps> = ({
  form,
  onOpenBillModal,
  onOpenCostCentreModal
}) => {
  const { vouchers } = useApp();
  const { tr, tm } = useTranslation();
  const { alterLedger, modal: alterModal } = useAlterMaster();
  const {
    activeType,
    ledgers = [],
    groups = [],
    partyLedgerId,
    setPartyLedgerId,
    sourceVoucherId,
    setSourceVoucherId,
    stockEntries,
    setStockEntries,
    handleUpdateStockEntry,
    billReferences = [],
    openMasterModal
  } = form;

  const [priceLevels, setPriceLevels] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedLevelId, setSelectedLevelId] = useState('');

  const isSalesSide = ['Sales', 'Sales Order', 'Quotation', 'Proforma Invoice', 'Delivery Note'].includes(activeType);

  useEffect(() => {
    if (!isSalesSide) return;
    fetchPriceLevels().then((list) => setPriceLevels(list || [])).catch(() => {});
  }, [isSalesSide]);

  const handleApplyPriceLevel = async (levelId: string) => {
    setSelectedLevelId(levelId);
    if (!levelId || stockEntries.length === 0) return;
    for (let idx = 0; idx < stockEntries.length; idx++) {
      const se = stockEntries[idx];
      const qtyMilli = se.qtyMilli ?? Math.round((se.qty || 0) * 1000);
      const resolved = await resolveItemRate(se.itemId, levelId, qtyMilli || 1000);
      if (resolved && resolved.ratePaise > 0) {
        handleUpdateStockEntry(idx, {
          ratePaise: resolved.ratePaise,
          discountPercent: (resolved.discountBp || 0) / 100
        });
      }
    }
  };

  const party = ledgers.find((l) => l.id === partyLedgerId);
  const partyClosingSigned = React.useMemo(
    () => computeLedgerClosingSigned(party, vouchers),
    [party, vouchers]
  );
  const currentBillPartySigned = React.useMemo(() => {
    const pe = (form.entries || []).find((e) => e.ledgerId === partyLedgerId);
    if (!pe || !pe.amountPaise) return 0;
    return pe.type === 'Dr' ? pe.amountPaise : -pe.amountPaise;
  }, [form.entries, partyLedgerId]);
  const projectedPartySigned = partyClosingSigned + currentBillPartySigned;
  const isTaxVoucher = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'].includes(activeType);
  const partyOptions = ledgers.map((l) => {
    const translatedGroup = l.groupName ? tm(l.groupName) : l.groupId;
    return {
      id: l.id,
      label: tm(l.name, l.localName),
      subLabel: translatedGroup,
      badge: l.state ? tr(l.state) : undefined,
      searchText: ledgerSearchText(l, [tm(l.name, l.localName), translatedGroup])
    };
  });

  const sourceMap: Partial<Record<VoucherType, VoucherType[]>> = {
    Sales: ['Delivery Note', 'Sales Order', 'Proforma Invoice', 'Quotation'],
    'Delivery Note': ['Sales Order', 'Quotation'],
    Purchase: ['Receipt Note', 'Purchase Order'],
    'Receipt Note': ['Purchase Order']
  };
  const sourceTypes = sourceMap[activeType];
  const availableChallans = sourceTypes
    ? (vouchers || []).filter(
        (v) =>
          sourceTypes.includes(v.voucherType) &&
          !v.isCancelled &&
          (!partyLedgerId || v.partyLedgerId === partyLedgerId) &&
          (v.stockEntries?.length || 0) > 0
      )
    : [];

  return (
    <div className="bg-surface p-2.5 rounded-xl border border-line shadow-sm space-y-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-fg-secondary">
              {tr(['Sales', 'Delivery Note', 'Rejections In', 'Sales Order', 'Quotation', 'Proforma Invoice'].includes(activeType)
                ? 'Customer / Buyer Party'
                : 'Supplier / Vendor Party')}
            </label>
            {!form.isDisplayMode && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => openMasterModal('ledger', (newId) => setPartyLedgerId(newId))}
                className="text-xs text-accent hover:underline flex items-center space-x-1 font-medium"
              >
                <Plus className="w-3 h-3" />
                <span>{tr('Alt+C New Party')}</span>
              </button>
            )}
          </div>
          <SearchableSelect
            id="voucher-party-select"
            openOnFocus={!form.isDisplayMode}
            value={partyLedgerId}
            options={partyOptions}
            placeholder={tr('Select or search party ledger...')}
            onChange={(id) => setPartyLedgerId(id)}
            onEnter={() => {
              const revEl = document.getElementById('voucher-sales-ledger-select') as HTMLElement | null;
              if (revEl) {
                revEl.focus();
                return;
              }
              const nextCell =
                (document.querySelector('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null) ||
                (document.querySelector('[data-grid-id][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null);
              if (nextCell) {
                nextCell.focus();
                return;
              }
              document.getElementById('voucher-add-line-btn')?.click();
              requestAnimationFrame(() => {
                (document.querySelector('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null)?.focus();
              });
            }}
            onBackspace={() => document.getElementById('voucher-ref-input')?.focus()}
            onEsc={() => document.getElementById('voucher-ref-input')?.focus()}
            onAltC={() => openMasterModal('ledger', (newId) => setPartyLedgerId(newId))}
            onAlter={alterLedger}
          />
        </div>

        {partyLedgerId && (
          <div className="text-xs bg-surface-subtle px-3 py-1.5 rounded-xl border border-line shrink-0 tabular-nums flex flex-wrap items-center gap-3">
            <div>
              <div className="text-fg-muted">GSTIN: <span className="text-fg">{party?.gstin || tr('Unregistered')}</span></div>
              <div className="text-fg-muted">{tr('State:')}{' '}<span className="text-accent">{party?.state || tr('Default')}</span></div>
            </div>
            <div className="border-l border-line pl-3">
              <div className="text-fg-muted">
                {tr('Cur Bal')}:{' '}
                <span className={`font-bold ${partyClosingSigned >= 0 ? 'text-fg' : 'text-success'}`}>
                  {formatPaise(Math.abs(partyClosingSigned))} {partyClosingSigned >= 0 ? 'Dr' : 'Cr'}
                </span>
              </div>
              {currentBillPartySigned !== 0 && (
                <div className={Boolean(party?.creditLimitPaise && projectedPartySigned > party.creditLimitPaise) ? 'text-danger font-bold' : 'text-fg-muted'}>
                  {tr('After bill')}:{' '}
                  <span className="font-semibold">
                    {formatPaise(Math.abs(projectedPartySigned))} {projectedPartySigned >= 0 ? 'Dr' : 'Cr'}
                  </span>
                </div>
              )}
              {Boolean(party?.creditLimitPaise && party.creditLimitPaise > 0) && (
                <div
                  className={
                    partyClosingSigned > (party?.creditLimitPaise || 0) ? 'text-danger font-bold' : 'text-fg-muted'
                  }
                >
                  Limit: {formatPaise(party!.creditLimitPaise!)}
                </div>
              )}
              {isTaxVoucher && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => form.setIsInterState?.(!form.isInterState)}
                  title="Toggle Intrastate (CGST+SGST) vs Interstate (IGST)"
                  className="text-accent hover:underline font-semibold"
                >
                  Supply: {form.isInterState ? 'Interstate (IGST)' : 'Intrastate (CGST+SGST)'}
                </button>
              )}
            </div>
            {isBillWiseLedger(partyLedgerId, ledgers, groups) && onOpenBillModal && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => onOpenBillModal(form.entries.findIndex((e) => e.ledgerId === partyLedgerId))}
                className="px-2.5 py-1.5 rounded bg-surface border border-accent text-accent font-bold hover:bg-app"
              >
                Bills ({billReferences.length || 'Auto New Ref'})
              </button>
            )}
            {onOpenCostCentreModal && form.entries.length >= 2 && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  const idx = form.entries.findIndex((e) => e.ledgerId !== partyLedgerId);
                  onOpenCostCentreModal(idx >= 0 ? idx : 1);
                }}
                title="Allocate invoice revenue/expense to a Cost Centre or Project"
                className="px-2.5 py-1.5 rounded bg-surface border border-line text-fg font-bold hover:border-accent"
              >
                CC ({form.costCentres?.length || 0})
              </button>
            )}
          </div>
        )}
      </div>

      <VoucherRevenueLedgerRow form={form} />

      {party?.isBankOrCash && ['Sales', 'Credit Note', 'Receipt', 'Proforma Invoice', 'Delivery Note'].includes(activeType) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-line text-xs">
          <div>
            <label className="block text-[11px] text-fg-muted mb-0.5">
              {tr('Buyer / Customer Name (Optional — for Bill Print)')}
            </label>
            <input
              id="voucher-cash-buyer-name"
              type="text"
              aria-label="Cash buyer name"
              disabled={form.isDisplayMode}
              value={form.voucherDraft.draft.cashBuyerName || ''}
              onChange={(e) => form.voucherDraft.updateDraft({ cashBuyerName: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  document.getElementById('voucher-cash-buyer-phone')?.focus();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  document.getElementById('voucher-sales-ledger-select')?.focus();
                }
              }}
              placeholder={tr('Walk-in customer / party name')}
              className="w-full bg-app border border-line rounded px-2 py-1 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-0.5">{tr('Phone (Optional)')}</label>
            <input
              id="voucher-cash-buyer-phone"
              type="text"
              aria-label="Cash buyer phone"
              disabled={form.isDisplayMode}
              value={form.voucherDraft.draft.cashBuyerPhone || ''}
              onChange={(e) => form.voucherDraft.updateDraft({ cashBuyerPhone: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  document.getElementById('voucher-cash-buyer-gstin')?.focus();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  document.getElementById('voucher-cash-buyer-name')?.focus();
                }
              }}
              placeholder={tr('Mobile number')}
              className="w-full bg-app border border-line rounded px-2 py-1 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-0.5">{tr('Buyer GSTIN (Optional)')}</label>
            <input
              id="voucher-cash-buyer-gstin"
              type="text"
              aria-label="Cash buyer GSTIN"
              disabled={form.isDisplayMode}
              value={form.voucherDraft.draft.cashBuyerGstin || ''}
              onChange={(e) => form.voucherDraft.updateDraft({ cashBuyerGstin: e.target.value.toUpperCase() })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                  e.preventDefault();
                  const row0 = document.querySelector('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null;
                  if (row0) row0.focus();
                  else {
                    document.getElementById('voucher-add-line-btn')?.click();
                    requestAnimationFrame(() => {
                      (document.querySelector('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null)?.focus();
                    });
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  document.getElementById('voucher-cash-buyer-phone')?.focus();
                }
              }}
              placeholder="29ABCDE1234F1Z5"
              className="w-full bg-app border border-line rounded px-2 py-1 text-xs font-mono text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>
      )}

      {alterModal}

      {( (sourceTypes && availableChallans.length > 0) || (isSalesSide && priceLevels.length > 0) ) && (
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-line text-xs font-mono">
          {sourceTypes && availableChallans.length > 0 && (
            <div className="flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-accent" />
              <span className="text-fg-muted">Track Order / Challan:</span>
              <select
                aria-label={`Link ${sourceTypes[0]}`}
                value={sourceVoucherId || ''}
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) {
                    setSourceVoucherId?.(undefined);
                    return;
                  }
                  const ch = availableChallans.find((c) => c.id === id);
                  if (ch) {
                    setSourceVoucherId?.(ch.id);
                    if (ch.partyLedgerId) setPartyLedgerId(ch.partyLedgerId);
                    if (ch.stockEntries?.length) {
                      setStockEntries(ch.stockEntries.map((se) => ({ ...se })));
                    }
                  }
                }}
                className="bg-app border border-line rounded px-2 py-1 text-fg"
              >
                <option value="">-- Select Order / Challan No --</option>
                {availableChallans.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.voucherType}: {c.voucherNumber} ({c.date}) — {c.partyName || 'Party'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isSalesSide && priceLevels.length > 0 && (
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-accent" />
              <span className="text-fg-muted">Price Level:</span>
              <select
                aria-label="Apply Price Level"
                value={selectedLevelId}
                onChange={(e) => void handleApplyPriceLevel(e.target.value)}
                className="bg-app border border-line rounded px-2 py-1 text-fg"
              >
                <option value="">Standard Rate</option>
                {priceLevels.map((pl) => (
                  <option key={pl.id} value={pl.id}>{pl.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
