import React, { useEffect, useState } from 'react';
import { VoucherCostCentreAlloc } from '../../types';
import { formatPaise, paiseToRupees, rupeesToPaise } from '../../utils/formatters';
import { createCostCentre, fetchCostCentres } from '../../services/voucherExtrasService';
import { Plus, Trash2, X } from 'lucide-react';
import { handleMasterFormKeyDown } from '../../utils/formEnterFlow';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

interface CostCentreModalProps {
  isOpen: boolean;
  onClose: () => void;
  entryIndex: number;
  ledgerName: string;
  entryAmountPaise: number;
  existingAllocs: VoucherCostCentreAlloc[];
  onSaveAllocs: (allocsForEntry: VoucherCostCentreAlloc[]) => void;
}

export const CostCentreModal: React.FC<CostCentreModalProps> = ({
  isOpen,
  onClose,
  entryIndex,
  ledgerName,
  entryAmountPaise,
  existingAllocs,
  onSaveAllocs
}) => {
  const [centres, setCentres] = useState<any[]>([]);
  const [rows, setRows] = useState<VoucherCostCentreAlloc[]>([]);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const loadCentres = async () => {
    const list = await fetchCostCentres();
    setCentres(list || []);
    return list || [];
  };

  useEffect(() => {
    if (!isOpen) return;
    loadCentres().then((list) => {
      if (existingAllocs.length > 0) {
        setRows(existingAllocs);
      } else if (list.length > 0) {
        setRows([
          {
            entryIndex,
            costCentreId: list[0].id,
            costCentreName: list[0].name,
            amountPaise: entryAmountPaise
          }
        ]);
      } else {
        setRows([]);
      }
    });
  }, [isOpen, entryIndex]);

  if (!isOpen) return null;

  const totalAllocated = rows.reduce((s, r) => s + (r.amountPaise || 0), 0);
  const remaining = entryAmountPaise - totalAllocated;

  const handleQuickCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const created = await createCostCentre(trimmed, 'cost');
      const fresh = await loadCentres();
      if (created?.id) {
        if (!fresh.some((c: any) => c.id === created.id)) {
          setCentres([...fresh, created]);
        }
        setRows([
          ...rows,
          {
            entryIndex,
            costCentreId: created.id,
            costCentreName: created.name,
            amountPaise: Math.max(0, remaining)
          }
        ]);
        setNewName('');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleApply = () => {
    onSaveAllocs(rows.filter((r) => r.costCentreId && r.amountPaise > 0));
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      onConfirm={() => { if (totalAllocated <= entryAmountPaise) handleApply(); }}
      ariaLabel={`Cost Centre Allocation — ${ledgerName || `Line ${entryIndex + 1}`}`}
      maxWidthClass="max-w-2xl"
      panelClassName="border-2 border-accent text-xs"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <form
        onSubmit={(e) => { e.preventDefault(); if (totalAllocated <= entryAmountPaise) handleApply(); }}
        onKeyDown={handleMasterFormKeyDown}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 bg-app border-b border-line flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-fg font-mono uppercase">
              Cost Centre Allocation — {ledgerName || `Line ${entryIndex + 1}`}
            </h2>
            <p className="text-fg-muted font-mono">
              Line Amount: <span className="text-accent font-bold">{formatPaise(entryAmountPaise)}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1" aria-label="Close cost centre modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
          {/* Quick Inline Cost Centre Create */}
          <div className="flex items-center gap-2 bg-app p-2 rounded border border-line">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newName.trim()) {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleQuickCreate();
                }
              }}
              placeholder="New Cost Centre name (e.g. Delhi Branch, Project Alpha)..."
              className="flex-1 bg-surface border border-line rounded px-2.5 py-1 text-fg font-mono focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <button
              type="button"
              onClick={handleQuickCreate}
              disabled={creating || !newName.trim()}
              className="px-3 py-1 rounded bg-surface border border-accent text-accent font-bold font-mono flex items-center gap-1 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create & Add</span>
            </button>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={centres.length === 0}
              onClick={() =>
                setRows([
                  ...rows,
                  {
                    entryIndex,
                    costCentreId: centres[0].id,
                    costCentreName: centres[0].name,
                    amountPaise: Math.max(0, remaining)
                  }
                ])
              }
              className="px-2.5 py-1 rounded bg-surface border border-line text-fg font-mono flex items-center gap-1 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Allocation Row</span>
            </button>
          </div>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-app text-fg-muted font-mono uppercase">
                <th className="py-2 px-2">Cost Centre / Project</th>
                <th className="py-2 px-2 w-36 text-right">Amount (₹)</th>
                <th className="py-2 px-2 w-12 text-center">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-5 text-center text-fg-muted">
                    No cost centres assigned yet. Create one above or click &quot;Add Allocation Row&quot;.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-2">
                      <select
                        aria-label="Pick cost centre"
                        value={r.costCentreId}
                        onChange={(e) => {
                          const cc = centres.find((c) => c.id === e.target.value);
                          const next = [...rows];
                          next[idx] = { ...next[idx], costCentreId: e.target.value, costCentreName: cc?.name || '' };
                          setRows(next);
                        }}
                        className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
                      >
                        {centres.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.category_name || c.kind})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-2">
                      <NumericTextInput
                        maxDecimals={2}
                        aria-label="Cost centre amount"
                        value={r.amountPaise ? paiseToRupees(r.amountPaise) : ''}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx] = { ...next[idx], amountPaise: rupeesToPaise(e.target.value) };
                          setRows(next);
                        }}
                        className="w-full bg-app border border-line rounded px-2 py-1 text-right font-mono text-fg"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                        className="text-danger p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 bg-app border-t border-line flex items-center justify-between font-mono">
          <span className={remaining < 0 ? 'text-danger font-bold' : 'text-fg-muted'}>
            Allocated: <strong className="text-fg">{formatPaise(totalAllocated)}</strong> • Unallocated: {formatPaise(remaining)}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-surface border border-line text-fg-muted">
              Cancel
            </button>
            <button
              type="submit"
              disabled={totalAllocated > entryAmountPaise}
              className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-accent"
            >
              Save Allocation (Ctrl+A)
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};
