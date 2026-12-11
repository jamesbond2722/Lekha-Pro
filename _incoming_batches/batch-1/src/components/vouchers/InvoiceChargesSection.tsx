/**
 * InvoiceChargesSection.tsx
 * ---------------------------------------------------------------------------
 * Batch 1 Task 1C: charges & discounts UI.
 *  - Row kind: charge | discount (user ALWAYS types a positive amount; the UI
 *    renders "âˆ’ â‚¹100.00" for discounts).
 *  - Charges: Sec 8 / 15(2)(c) Composite (principal item rate) by default,
 *    with Mixed Supply (Sec 8(b) highest), Custom Rate, and Non-Taxable /
 *    Pure Agent (Rule 33) options.
 *  - Discounts: Sec 15(3)(a) Pre-supply Trade (reduces taxable + GST) or
 *    Sec 15(3)(b) Post-supply Cash (Sales: Dr Cash Discount Allowed;
 *    Purchase: Cr Cash Discount Received).
 *  - Ledger picker is restricted to Expenses + Incomes (never Debtors,
 *    Creditors, Cash, or Assets). Non-data buttons are tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import { LedgerPicker } from '../common/LedgerPicker';
import { MoneyInput } from '../common/inputs/MoneyInput';
import type { ChargeOrDiscountInput, ChargeGstMode, DiscountGstMode } from './chargeDiscountCalculator';

export interface InvoiceChargesSectionProps {
  activeType: 'sales' | 'purchase';
  rows: ChargeOrDiscountInput[];
  ledgers: Array<{ id: string; name: string }>;
  groups: Array<{ id: string; name: string }>;
  onChange: (rows: ChargeOrDiscountInput[]) => void;
  onAddRow: (kind: 'charge' | 'discount') => void;
  onRemoveRow: (idx: number) => void;
  formatPaise: (paise: number) => string;
}

export const InvoiceChargesSection: React.FC<InvoiceChargesSectionProps> = ({
  activeType,
  rows,
  ledgers,
  groups,
  onChange,
  onAddRow,
  onRemoveRow,
  formatPaise,
}) => {
  const update = (idx: number, patch: Partial<ChargeOrDiscountInput>) => {
    const next = rows.slice();
    next[idx] = { ...next[idx], ...patch } as ChargeOrDiscountInput;
    onChange(next);
  };

  return (
    <div className="border-t border-line bg-surface p-2 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-fg-muted">Charges &amp; Discounts</span>
        <div className="flex gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onAddRow('charge')}
            className="px-2 py-0.5 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
          >
            + Charge
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onAddRow('discount')}
            className="px-2 py-0.5 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
          >
            &minus; Discount
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="text-xs text-fg-muted py-1">
          No charges or discounts. Add one to tax freight / packing or apply a
          trade / cash discount.
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-fg-muted text-xs border-b border-line">
              <th className="px-1 py-1 text-left">Kind</th>
              <th className="px-1 py-1 text-left">Ledger</th>
              <th className="px-1 py-1 text-left">GST Mode</th>
              <th className="px-1 py-1 text-right">Amount</th>
              <th className="px-1 py-1 w-8" aria-label="Remove"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx} className="border-b border-line">
                <td className="px-1 py-0.5 text-xs">
                  {row.rowKind === 'charge' ? (
                    <span className="text-fg">Charge</span>
                  ) : (
                    <span className="text-accent">Discount</span>
                  )}
                </td>
                <td className="px-1 py-0.5">
                  <LedgerPicker
                    voucherType={activeType === 'sales' ? 'Sales' : 'Purchase'}
                    field="charges"
                    ledgers={ledgers}
                    groups={groups}
                    value={row.ledgerId}
                    onChange={(v) => update(idx, { ledgerId: v })}
                  />
                </td>
                <td className="px-1 py-0.5">
                  {row.rowKind === 'charge' ? (
                    <select
                      value={row.gstMode}
                      onChange={(e) =>
                        update(idx, {
                          gstMode: e.target.value as ChargeGstMode,
                        } as Partial<ChargeOrDiscountInput>)
                      }
                      className="px-1 py-0.5 text-xs text-fg bg-surface border border-line rounded"
                    >
                      <option value="composite_principal">
                        Composite (Principal)
                      </option>
                      <option value="mixed_highest">Mixed (Highest Rate)</option>
                      <option value="custom_rate">Custom Rate</option>
                      <option value="non_taxable">Non-Taxable / Pure Agent</option>
                    </select>
                  ) : (
                    <select
                      value={row.gstMode}
                      onChange={(e) =>
                        update(idx, {
                          gstMode: e.target.value as DiscountGstMode,
                        } as Partial<ChargeOrDiscountInput>)
                      }
                      className="px-1 py-0.5 text-xs text-fg bg-surface border border-line rounded"
                    >
                      <option value="pre_tax_trade">Pre-Tax Trade (Sec 15(3)(a))</option>
                      <option value="post_tax_cash">Post-Tax Cash (Sec 15(3)(b))</option>
                    </select>
                  )}
                </td>
                <td className="px-1 py-0.5 text-right">
                  <span className="text-fg-muted mr-1 text-xs">
                    {row.rowKind === 'discount' ? '\u2212' : '+'}
                  </span>
                  <MoneyInput
                    value={row.amountPaise}
                    onChange={(v) =>
                      update(idx, { amountPaise: Math.abs(v) })
                    }
                  />
                </td>
                <td className="px-1 py-0.5 w-8">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Remove line"
                    title="Remove line"
                    onClick={() => onRemoveRow(idx)}
                    className="text-fg-muted hover:text-danger"
                  >
                    &times;
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="text-[11px] text-fg-muted">
        Pre-tax trade discount reduces taxable value &amp; GST (apportioned
        pro-rata). Post-tax cash discount only affects net payable. Income-tax
        TCS is applied after GST.
      </div>
    </div>
  );
};
