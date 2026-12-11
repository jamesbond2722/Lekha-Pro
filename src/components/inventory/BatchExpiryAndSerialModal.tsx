import React, { useState } from 'react';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import { formatQty, parseQty } from '../../utils/formatters';
import { X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

interface RegisterBatchModalProps {
  stockItems: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}

export const RegisterBatchModal: React.FC<RegisterBatchModalProps> = ({
  stockItems,
  onClose,
  onSaved,
  onError
}) => {
  const [itemId, setItemId] = useState(stockItems[0]?.id || '');
  const [batchNo, setBatchNo] = useState('');
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [mrpRupees, setMrpRupees] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemId || !batchNo.trim() || !expiryDate) return;
    setSaving(true);
    try {
      await inventoryAdvancedService.createBatch({
        itemId,
        batchNo: batchNo.trim(),
        mfgDate: mfgDate || null,
        expiryDate,
        mrpPaise: Math.round((parseFloat(mrpRupees || '0') || 0) * 100)
      });
      await onSaved(`Registered batch #${batchNo.trim()}.`);
      onClose();
    } catch (err: any) {
      onError(err?.message || 'Failed to create batch.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel="Register Stock Batch"
      maxWidthClass="max-w-md"
      panelClassName="border-accent rounded-lg"
    >
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-accent uppercase font-mono">Register Stock Batch</h3>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-fg-muted mb-1">Stock Item *</label>
            <select autoFocus value={itemId} onChange={(e) => setItemId(e.target.value)}
              className="w-full bg-app border border-line p-2 rounded text-fg">
              {stockItems.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-fg-muted mb-1">Batch Number *</label>
              <input type="text" required value={batchNo} onChange={(e) => setBatchNo(e.target.value)}
                placeholder="e.g. B-2026-01" className="w-full bg-app border border-line p-2 rounded font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-muted mb-1">MRP (₹)</label>
              <NumericTextInput maxDecimals={2} value={mrpRupees} onChange={(e) => setMrpRupees(e.target.value)}
                placeholder="0.00" className="w-full bg-app border border-line p-2 rounded font-mono text-fg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-fg-muted mb-1">Mfg Date</label>
              <input type="date" value={mfgDate} onChange={(e) => setMfgDate(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-muted mb-1">Expiry Date *</label>
              <input type="date" required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded font-mono text-fg" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 bg-app border border-line text-fg rounded">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded">
              {saving ? 'Saving...' : 'Save Batch'}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

interface FefoAndSerialPanelProps {
  stockItems: Array<{ id: string; name: string }>;
  godowns: Array<{ id: string; name: string }>;
  currentDate: string;
}

export const FefoAndSerialPanel: React.FC<FefoAndSerialPanelProps> = ({
  stockItems,
  godowns,
  currentDate
}) => {
  const [itemId, setItemId] = useState(stockItems[0]?.id || '');
  const [godownId, setGodownId] = useState('');
  const [reqQty, setReqQty] = useState('10');
  const [fefoRes, setFefoRes] = useState<{ allocations: Array<{ batchNo: string; expiryDate: string; qtyMilli: number }>; fulfilledQtyMilli: number; shortageQtyMilli: number } | null>(null);
  const [serials, setSerials] = useState<string[]>([]);
  const [warrantyItems, setWarrantyItems] = useState<Array<{ serial_no: string; warranty_to: string | null; status: string }>>([]);

  const runChecks = async () => {
    if (!itemId) return;
    const [fRes, availSer, wList] = await Promise.all([
      inventoryAdvancedService.getFefoBatches({
        itemId,
        godownId: godownId || undefined,
        asOfDate: currentDate,
        requiredQtyMilli: parseQty(reqQty || '0')
      }).catch(() => null),
      inventoryAdvancedService.getAvailableSerials(itemId).catch(() => []),
      inventoryAdvancedService.getWarrantyExpiryList(currentDate).catch(() => [])
    ]);
    if (fRes) setFefoRes(fRes);
    setSerials(availSer || []);
    setWarrantyItems((wList || []).slice(0, 8));
  };

  return (
    <div className="bg-surface border border-line rounded p-3 space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-accent uppercase font-mono">FEFO Pick Simulator &amp; Serial Check:</span>
        <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="bg-app border border-line px-2 py-1 rounded text-fg">
          {stockItems.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
        <select value={godownId} onChange={(e) => setGodownId(e.target.value)} className="bg-app border border-line px-2 py-1 rounded text-fg">
          <option value="">All Godowns</option>
          {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <NumericTextInput maxDecimals={3} value={reqQty} onChange={(e) => setReqQty(e.target.value)}
          className="w-20 bg-app border border-line px-2 py-1 rounded font-mono text-fg" placeholder="Qty" />
        <button type="button" onClick={() => void runChecks()}
          className="px-3 py-1 bg-accent text-accent-fg font-bold rounded">Suggest FEFO &amp; Serials</button>
      </div>

      {fefoRes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-app border border-line rounded p-2.5">
          <div>
            <div className="font-bold text-accent mb-1">
              FEFO Batch Allocation (Fulfilled: {formatQty(fefoRes.fulfilledQtyMilli)} • Short: {formatQty(fefoRes.shortageQtyMilli)})
            </div>
            {fefoRes.allocations.length === 0 ? (
              <div className="text-fg-muted">No unexpired batch stock available.</div>
            ) : (
              fefoRes.allocations.map((a, i) => (
                <div key={i} className="font-mono">{a.batchNo} (Exp {a.expiryDate}): {formatQty(a.qtyMilli)}</div>
              ))
            )}
          </div>
          <div>
            <div className="font-bold text-accent mb-1">Available Serials ({serials.length}) &amp; Warranty Alerts ({warrantyItems.length})</div>
            <div className="font-mono text-fg-muted truncate">{serials.slice(0, 6).join(', ') || 'No available serials for item'}</div>
            {warrantyItems.length > 0 && (
              <div className="text-danger font-mono mt-1">Warranty due: {warrantyItems.map((w) => w.serial_no).join(', ')}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
