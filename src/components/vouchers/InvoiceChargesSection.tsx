import React from 'react';
import { Ledger, VoucherCharge } from '../../types';
import { formatPaise, generateId, paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { LedgerPicker } from '../common/LedgerPicker';
import { RoundOffMethod } from './voucherTaxRecalculator';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getDbBridge } from '../../services/dbBridge';
import { NumericTextInput } from '../common/inputs';
import { useAlterMaster } from '../masters/useAlterMaster';

interface InvoiceChargesSectionProps {
  ledgers: Ledger[];
  charges: VoucherCharge[];
  onChangeCharges: (next: VoucherCharge[]) => void;
  roundOffMethod: RoundOffMethod;
  onChangeRoundOffMethod: (method: RoundOffMethod) => void;
  roundOffLedgerId: string;
  onChangeRoundOffLedgerId: (id: string) => void;
  roundOffPaise: number;
  openMasterModal: (type: any, cb?: (id: string, name: string) => void) => void;
  voucherType?: string;
  principalGstRateBp?: number;
  subtotalPaise?: number;
  isDisplayMode?: boolean;
}

export const InvoiceChargesSection: React.FC<InvoiceChargesSectionProps> = ({
  ledgers = [],
  charges = [],
  onChangeCharges,
  roundOffMethod = 'none',
  onChangeRoundOffMethod,
  roundOffLedgerId = '',
  onChangeRoundOffLedgerId,
  roundOffPaise = 0,
  openMasterModal,
  voucherType = 'Sales',
  principalGstRateBp = 1800,
  subtotalPaise = 0,
  isDisplayMode = false
}) => {
  const { groups = [], refreshData } = useApp();
  const { alterLedger, modal: alterModal } = useAlterMaster();
  const [editingRoundLedger, setEditingRoundLedger] = React.useState(false);
  const autoRoundLedger = ledgers.find((l) => /round(ing)?[\s_-]*off/i.test(l.name));
  const activeRoundLedgerId = roundOffLedgerId || autoRoundLedger?.id || '';
  const activeRoundLedgerName = ledgers.find((l) => l.id === activeRoundLedgerId)?.name || autoRoundLedger?.name || '';

  React.useEffect(() => {
    if (roundOffMethod === 'none' || activeRoundLedgerId || isDisplayMode) return;
    const ensure = getDbBridge()?.ensureRoundOffLedger;
    if (!ensure) return;
    void ensure().then((res) => {
      if (res?.success && res.ledgerId) {
        onChangeRoundOffLedgerId(res.ledgerId);
        void refreshData?.();
      }
    }).catch((err) => console.warn('[InvoiceChargesSection] Could not ensure Round Off ledger:', err instanceof Error ? err.message : String(err)));
  }, [roundOffMethod, activeRoundLedgerId, isDisplayMode, onChangeRoundOffLedgerId, refreshData]);

  const addCharge = (preset?: 'freight' | 'packing' | 'trade_discount' | 'discount') => {
    const isOutward = voucherType === 'Sales' || voucherType === 'Credit Note';
    const matchName =
      preset === 'freight'
        ? /freight|transport|delivery/i
        : preset === 'packing'
        ? /packing/i
        : preset === 'trade_discount'
        ? /trade\s*discount|discount/i
        : preset === 'discount'
        ? (isOutward ? /cash\s*discount\s*allowed|discount\s*allowed|discount/i : /cash\s*discount\s*received|discount\s*received|discount/i)
        : null;
    const matched = matchName ? ledgers.find((l) => matchName.test(l.name)) : undefined;
    const isFreightOrPacking = preset === 'freight' || preset === 'packing';
    onChangeCharges([
      ...charges,
      {
        id: generateId('chg'),
        ledgerId: matched?.id || '',
        ledgerName: matched?.name || (preset === 'trade_discount' ? 'Bill Trade Discount (Pre-Tax)' : preset === 'discount' ? (isOutward ? 'Cash Discount Allowed' : 'Cash Discount Received') : ''),
        amountPaise: 0,
        percentBp: 0,
        discountMode: preset === 'trade_discount' ? 'pre_tax_trade' : preset === 'discount' ? 'post_tax_cash' : undefined,
        gstRateBp: isFreightOrPacking ? principalGstRateBp : 0,
        taxableFlag: isFreightOrPacking,
      }
    ]);
  };

  const updateCharge = (idx: number, patch: Partial<VoucherCharge>) => {
    const next = [...charges];
    next[idx] = { ...next[idx], ...patch };
    onChangeCharges(next);
  };

  const removeCharge = (idx: number) => {
    onChangeCharges(charges.filter((_, i) => i !== idx));
  };

  const isTradeDiscountRow = (chg: VoucherCharge) => chg.discountMode === 'pre_tax_trade';
  const isCashDiscountRow = (chg: VoucherCharge) => chg.discountMode === 'post_tax_cash' || (!isTradeDiscountRow(chg) && (chg.amountPaise < 0 || /discount/i.test(chg.ledgerName || '')));

  const hasExtras = charges.length > 0 || (roundOffMethod !== 'none' && (!activeRoundLedgerId || editingRoundLedger));

  return (
    <div className="bg-surface rounded-xl border border-line px-4 py-2.5 space-y-2.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-fg-secondary">
            Extra Charges, Cash Discount &amp; Round-Off
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-fg-muted">Round Off:</span>
            <select
              tabIndex={-1}
              aria-label="Round off method"
              value={roundOffMethod}
              onChange={(e) => onChangeRoundOffMethod(e.target.value as RoundOffMethod)}
              className="bg-surface-subtle border border-line rounded-lg px-2 py-1 text-xs text-fg focus:outline-none focus:border-accent"
            >
              <option value="none">None</option>
              <option value="nearest">Nearest ₹1</option>
              <option value="up">Round Up</option>
              <option value="down">Round Down</option>
            </select>
          </div>
          {roundOffMethod !== 'none' && (
            <div className="flex items-center gap-2">
              <span className={`font-semibold tabular-nums ${roundOffPaise >= 0 ? 'text-success' : 'text-danger'}`}>
                {roundOffPaise >= 0 ? '+' : ''}
                {formatPaise(roundOffPaise)}
              </span>
              {activeRoundLedgerId && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setEditingRoundLedger((v) => !v)}
                  className="text-[11px] text-fg-muted hover:text-accent underline"
                  title="Change Round-Off adjustment ledger"
                >
                  ({activeRoundLedgerName} · Change)
                </button>
              )}
            </div>
          )}
        </div>

        {!isDisplayMode && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => addCharge('freight')}
              className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-[11px] font-medium text-fg-secondary hover:text-accent transition"
            >
              + Freight
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => addCharge('packing')}
              className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-[11px] font-medium text-fg-secondary hover:text-accent transition"
            >
              + Packing
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => addCharge('trade_discount')}
              className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-[11px] font-medium text-success transition"
              title="Pre-tax bill trade discount — reduces GST proportionally across items"
            >
              + Trade Discount (Pre-Tax)
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => addCharge('discount')}
              className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-[11px] font-medium text-warning transition"
              title="Post-supply settlement discount — leaves GST unchanged"
            >
              + Cash Discount
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => addCharge()}
              className="px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-xs font-medium text-accent inline-flex items-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Charge</span>
            </button>
          </div>
        )}
      </div>

      {hasExtras && (
        <div className="space-y-2 pt-2 border-t border-line">
          {charges.map((chg, idx) => {
            const isCashDisc = isCashDiscountRow(chg);
            const absPaise = Math.abs(chg.amountPaise || 0);
            return (
              <div
                key={chg.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-surface-subtle p-2 rounded-lg border border-line text-xs"
              >
                <div className="md:col-span-5">
                  <LedgerPicker
                    voucherType={voucherType}
                    field="charges"
                    ledgers={ledgers}
                    groups={groups}
                    value={chg.ledgerId}
                    onAlter={alterLedger}
                    onChange={(id) => {
                      const led = ledgers.find((l) => l.id === id);
                      const nextName = led?.name || '';
                      const becomesDisc = /discount/i.test(nextName);
                      updateCharge(idx, {
                        ledgerId: id,
                        ledgerName: nextName,
                        amountPaise: becomesDisc ? -absPaise : absPaise,
                      });
                    }}
                    onAltC={() =>
                      openMasterModal('ledger', (newId, newName) =>
                        updateCharge(idx, { ledgerId: newId, ledgerName: newName })
                      )
                    }
                  />
                </div>

                <div className="md:col-span-3 flex items-center gap-1.5">
                  <NumericTextInput
                    maxDecimals={2}
                    aria-label="Charge or discount percent"
                    placeholder="%"
                    value={chg.percentBp ? Number((chg.percentBp / 100).toFixed(2)) : ''}
                    onChange={(e) => {
                      const pct = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                      const bp = Math.round(pct * 100);
                      const computed = subtotalPaise > 0 ? Math.round((subtotalPaise * bp) / 10000) : 0;
                      const isNeg = isCashDisc || isTradeDiscountRow(chg);
                      updateCharge(idx, { percentBp: bp, amountPaise: isNeg ? -computed : computed });
                    }}
                    className="w-16 bg-surface border border-line rounded-lg px-1.5 py-1 text-right tabular-nums text-fg focus:outline-none focus:border-accent"
                  />
                  <span className="text-fg-muted">{isCashDisc || isTradeDiscountRow(chg) ? '-₹' : '₹'}</span>
                  <NumericTextInput
                    maxDecimals={2}
                    aria-label={isCashDisc ? 'Cash discount amount' : 'Charge amount'}
                    placeholder="0.00"
                    value={absPaise ? paiseToRupees(absPaise) : ''}
                    onChange={(e) => {
                      const enteredPaise = Math.abs(rupeesToPaise(e.target.value));
                      const isNeg = isCashDisc || isTradeDiscountRow(chg);
                      updateCharge(idx, { percentBp: 0, amountPaise: isNeg ? -enteredPaise : enteredPaise });
                    }}
                    className="w-full bg-surface border border-line rounded-lg px-2 py-1 text-right tabular-nums text-fg focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="md:col-span-3 flex items-center gap-2">
                  {isTradeDiscountRow(chg) ? (
                    <span className="text-[11px] text-success font-medium">
                      Pre-tax trade discount (reduces GST)
                    </span>
                  ) : isCashDisc ? (
                    <span className="text-[11px] text-warning">
                      Post-tax cash discount ({absPaise > 0 ? `- ${formatPaise(absPaise)}` : '₹0.00'})
                    </span>
                  ) : (
                    <>
                      <label className="flex items-center gap-1 text-fg-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(chg.taxableFlag)}
                          onChange={(e) => updateCharge(idx, { taxableFlag: e.target.checked })}
                        />
                        <span>GST</span>
                      </label>
                      {chg.taxableFlag && (
                        <select
                          aria-label="Charge GST rate"
                          value={Math.round((chg.gstRateBp || 0) / 100)}
                          onChange={(e) => updateCharge(idx, { gstRateBp: Number(e.target.value) * 100 })}
                          className="bg-surface border border-line rounded-lg px-1.5 py-0.5 text-xs text-fg"
                        >
                          {[0, 5, 12, 18, 28, 40].map((r) => (
                            <option key={r} value={r}>
                              {r}%
                            </option>
                          ))}
                        </select>
                      )}
                    </>
                  )}
                </div>

                {!isDisplayMode && (
                  <div className="md:col-span-1 text-right">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => removeCharge(idx)}
                      className="text-danger p-1 rounded-lg hover:bg-surface"
                      title="Remove charge"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {roundOffMethod !== 'none' && editingRoundLedger && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs pt-1">
              <div className="md:col-span-4 text-fg-muted font-medium">Round-Off Adjustment Ledger:</div>
              <div className="md:col-span-6">
                <LedgerPicker
                  voucherType={voucherType}
                  field="charges"
                  ledgers={ledgers}
                  groups={groups}
                  value={activeRoundLedgerId}
                  onAlter={alterLedger}
                  onChange={(id) => onChangeRoundOffLedgerId(id)}
                  onAltC={() => openMasterModal('ledger', (newId) => onChangeRoundOffLedgerId(newId))}
                />
              </div>
              <div className="md:col-span-2 text-right font-semibold tabular-nums">
                {!activeRoundLedgerId ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => openMasterModal('ledger', (newId) => onChangeRoundOffLedgerId(newId))}
                    className="text-warning hover:underline"
                  >
                    + Create Round Off
                  </button>
                ) : (
                  <span className={roundOffPaise >= 0 ? 'text-success' : 'text-danger'}>
                    {roundOffPaise >= 0 ? '+' : ''}
                    {formatPaise(roundOffPaise)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      {alterModal}
    </div>
  );
};
