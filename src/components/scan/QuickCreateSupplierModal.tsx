import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useApp } from '../../context/AppContext';
import { generateId } from '../../utils/formatters';
import { validateIndianGstin } from '../../shared/gstinValidator';

interface QuickCreateSupplierModalProps {
  isOpen: boolean;
  initialName: string;
  initialGstin: string;
  initialStateCode: string;
  onClose: () => void;
  onCreated: (ledgerId: string, ledgerName: string) => void;
}

export const QuickCreateSupplierModal: React.FC<QuickCreateSupplierModalProps> = ({
  isOpen, initialName, initialGstin, initialStateCode, onClose, onCreated,
}) => {
  const { groups = [], saveLedger } = useApp();
  const [name, setName] = useState(initialName);
  const [gstin, setGstin] = useState(initialGstin);
  const [stateCode, setStateCode] = useState(initialStateCode || (initialGstin ? initialGstin.slice(0, 2) : '29'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const creditorGroup =
    groups.find((g) => /sundry\s*creditors/i.test(g.name)) ||
    groups.find((g) => g.nature === 'Liability') ||
    groups[0];

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Supplier name is required.');
      return;
    }
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin) {
      const check = validateIndianGstin(cleanGstin);
      if (!check.valid) {
        setError(check.error || 'Invalid GSTIN.');
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const id = generateId('led');
      await saveLedger({
        id,
        name: cleanName,
        groupId: creditorGroup?.id || 'grp_sundry_creditors',
        groupName: creditorGroup?.name || 'Sundry Creditors',
        gstin: cleanGstin || undefined,
        stateCode: cleanGstin ? cleanGstin.slice(0, 2) : stateCode,
        openingBalancePaise: 0,
        openingBalanceType: 'Cr',
        isActive: true,
      } as any);
      onCreated(id, cleanName);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell isOpen={isOpen} onDismiss={onClose} ariaLabel="Create Supplier Ledger" maxWidthClass="max-w-md">
      <div className="p-4 space-y-3 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-sm text-fg border-b border-line pb-2">
          <UserPlus className="w-4 h-4 text-accent" />
          <span>Create Supplier Ledger</span>
        </div>
        <label className="block">
          <span className="text-fg-muted">Supplier Name *</span>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded border border-line bg-app px-2.5 py-1.5"
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-2 block">
            <span className="text-fg-muted">GSTIN (15 chars)</span>
            <input
              type="text"
              maxLength={15}
              value={gstin}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setGstin(v);
                if (v.length >= 2) setStateCode(v.slice(0, 2));
              }}
              className="mt-1 w-full rounded border border-line bg-app px-2.5 py-1.5 font-mono"
            />
          </label>
          <label className="block">
            <span className="text-fg-muted">State Code</span>
            <input
              type="text"
              maxLength={2}
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              className="mt-1 w-full rounded border border-line bg-app px-2.5 py-1.5 font-mono"
            />
          </label>
        </div>
        {error && <div className="p-2 rounded bg-danger/10 text-danger">{error}</div>}
        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <button type="button" onClick={onClose} className="px-3 py-1 rounded border border-line bg-surface">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-3.5 py-1 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Supplier'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
