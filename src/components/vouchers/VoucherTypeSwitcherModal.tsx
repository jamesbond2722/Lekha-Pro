import React, { useState } from 'react';
import { Layers, Plus, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import type { VoucherType } from '../../types';

export interface VoucherTypeGroup {
  title: string;
  hint: string;
  types: VoucherType[];
}

export const VOUCHER_TYPE_GROUPS: VoucherTypeGroup[] = [
  {
    title: 'Core Accounting',
    hint: 'Daily billing, collections, payments, bank & adjustments',
    types: ['Sales', 'Purchase', 'Receipt', 'Payment', 'Contra', 'Journal', 'Credit Note', 'Debit Note']
  },
  {
    title: 'Stock & Dispatch',
    hint: 'Godown transfers, stock-take, challans, rejections & job-work',
    types: ['Stock Journal', 'Physical Stock', 'Delivery Note', 'Receipt Note', 'Rejections In', 'Rejections Out', 'Material In', 'Material Out']
  },
  {
    title: 'Orders & Pre-Sales',
    hint: 'Track pending customer/supplier orders before invoicing',
    types: ['Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice', 'Delivery Challan']
  },
  {
    title: 'Non-Accounting / Audit Scenarios',
    hint: 'Temporary memos, month-end reversing accruals & optional scenarios',
    types: ['Memorandum', 'Reversing Journal', 'Optional']
  }
];

interface VoucherTypeSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectType: (type: VoucherType) => void;
  onPassType?: (type: VoucherType) => void;
  onCreateCustomType?: (customName: string, baseType: VoucherType) => void;
}

export const VoucherTypeSwitcherModal: React.FC<VoucherTypeSwitcherModalProps> = ({
  isOpen,
  onClose,
  onSelectType,
  onPassType,
  onCreateCustomType
}) => {
  const [mode, setMode] = useState<'pass' | 'filter'>(onPassType ? 'pass' : 'filter');
  const [showCreate, setShowCreate] = useState(false);
  const [customName, setCustomName] = useState('');
  const [baseType, setBaseType] = useState<VoucherType>('Sales');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onCreateCustomType?.(customName.trim(), baseType);
    setCustomName('');
    setShowCreate(false);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Switch Voucher Type (F4)"
      maxWidthClass="max-w-3xl"
      panelClassName="rounded-lg"
      header={
        <div className="px-4 py-3 bg-surface-subtle border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-fg text-sm">
            <Layers className="w-4 h-4 text-accent" />
            <span>Voucher Types (F4)</span>
          </div>
          <div className="flex items-center gap-2">
            {onPassType && (
              <div className="inline-flex rounded border border-line bg-app p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMode('pass')}
                  className={`px-2 py-0.5 rounded font-semibold ${mode === 'pass' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'}`}
                >
                  Pass New Voucher
                </button>
                <button
                  type="button"
                  onClick={() => setMode('filter')}
                  className={`px-2 py-0.5 rounded font-semibold ${mode === 'filter' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'}`}
                >
                  Filter DayBook
                </button>
              </div>
            )}
            {onCreateCustomType && (
              <button type="button" onClick={() => setShowCreate((v) => !v)} className="lp-btn-secondary text-xs">
                <Plus className="w-3.5 h-3.5" />
                <span>Create Custom Type</span>
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close Voucher Types" className="p-1 rounded text-fg-muted hover:text-fg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      }
    >
      <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-sm">
        {showCreate && (
          <form onSubmit={handleCreate} className="p-3 rounded-lg bg-surface-alt border border-line flex flex-wrap items-end gap-2 text-xs">
            <label className="flex flex-col gap-1 flex-1 min-w-[180px]">
              <span className="text-fg-muted">Custom Voucher Name (e.g. Export Invoice)</span>
              <input type="text" value={customName} onChange={(e) => setCustomName(e.target.value)} className="lp-input text-xs" required />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-fg-muted">Inherits Accounting Rules From</span>
              <select value={baseType} onChange={(e) => setBaseType(e.target.value as VoucherType)} className="lp-input text-xs">
                <option value="Sales">Sales</option>
                <option value="Purchase">Purchase</option>
                <option value="Receipt">Receipt</option>
                <option value="Payment">Payment</option>
                <option value="Journal">Journal</option>
                <option value="Stock Journal">Stock Journal</option>
              </select>
            </label>
            <button type="submit" className="lp-btn-primary text-xs">Save Type</button>
          </form>
        )}

        {VOUCHER_TYPE_GROUPS.map((grp) => (
          <div key={grp.title} className="space-y-1.5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-accent">{grp.title}</div>
              <div className="text-xs text-fg-muted">{grp.hint}</div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {grp.types.map((vt) => (
                <button
                  key={vt}
                  type="button"
                  onClick={() => {
                    if (mode === 'pass' && onPassType) onPassType(vt);
                    else onSelectType(vt);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-lg border border-line bg-surface hover:border-accent hover:bg-accent-soft text-left text-xs font-semibold text-fg transition"
                >
                  {vt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};
