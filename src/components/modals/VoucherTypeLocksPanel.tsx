import React, { useState } from 'react';
import { saveVoucherTypeLock } from '../../services/lockDateService';
import { Calendar, Plus, Trash2 } from 'lucide-react';

const VOUCHER_TYPE_CHOICES = [
  'Sales',
  'Purchase',
  'Credit Note',
  'Debit Note',
  'Receipt',
  'Payment',
  'Contra',
  'Journal'
];

interface VoucherTypeLocksPanelProps {
  voucherTypeLocks: Array<{ voucher_type_id: string; locked_till: string }>;
  onUpdated: (msg: string) => Promise<void>;
}

export const VoucherTypeLocksPanel: React.FC<VoucherTypeLocksPanelProps> = ({
  voucherTypeLocks,
  onUpdated
}) => {
  const [selectedType, setSelectedType] = useState('Sales');
  const [vtDate, setVtDate] = useState('');
  const [saving, setSaving] = useState(false);

  const handleApplyTypeLock = async () => {
    if (!vtDate) return;
    setSaving(true);
    try {
      await saveVoucherTypeLock({ voucherTypeId: selectedType, lockedTill: vtDate });
      setVtDate('');
      await onUpdated(`${selectedType} vouchers locked till ${vtDate}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleClearTypeLock = async (vtId: string) => {
    setSaving(true);
    try {
      await saveVoucherTypeLock({ voucherTypeId: vtId, lockedTill: null });
      await onUpdated(`Removed lock for ${vtId}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 bg-app border border-line p-4 rounded-lg text-xs">
      <div className="flex items-center space-x-2">
        <Calendar className="w-4 h-4 text-accent" />
        <span className="font-bold text-fg uppercase tracking-wider">Per-Voucher-Type Cutoff Locks</span>
      </div>
      <p className="text-fg-muted">
        Lock specific voucher types (for example lock Sales after GSTR-1 filing) while keeping other entries open.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Voucher Type Lock Choice"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="bg-surface border border-line rounded px-2.5 py-1.5 text-fg"
        >
          {VOUCHER_TYPE_CHOICES.map((vt) => (
            <option key={vt} value={vt}>{vt}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Voucher Type Lock Date"
          value={vtDate}
          onChange={(e) => setVtDate(e.target.value)}
          className="bg-surface border border-line rounded px-2.5 py-1.5 text-fg"
        />
        <button
          type="button"
          disabled={!vtDate || saving}
          onClick={() => void handleApplyTypeLock()}
          className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold inline-flex items-center gap-1 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Lock Type</span>
        </button>
      </div>

      {voucherTypeLocks.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {voucherTypeLocks.map((lock) => (
            <div key={lock.voucher_type_id} className="flex items-center justify-between bg-surface border border-line rounded px-3 py-1.5">
              <span>
                <strong className="text-accent">{lock.voucher_type_id}</strong> locked till{' '}
                <span className="font-mono font-bold">{lock.locked_till}</span>
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleClearTypeLock(lock.voucher_type_id)}
                className="text-danger hover:underline inline-flex items-center gap-1"
                title={`Unlock ${lock.voucher_type_id}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Unlock</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
