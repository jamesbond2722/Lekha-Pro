import React, { useEffect, useState } from 'react';
import { Download, Truck, X } from 'lucide-react';
import { ewayCenterService } from '../../services/ewayCenterService';
import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import type { EwayCenterRow } from '../../../electron/engine/gst/ewayCenterEngine';
import type { EwayPartBHistoryRecord, PartBReasonCode } from '../../../electron/engine/gst/ewayPartBEngine';

interface EwayPartBModalProps {
  row: EwayCenterRow | null;
  defaultStateCode?: number;
  onClose: () => void;
  onUpdated: (msg: string) => void;
}

export const EwayPartBModal: React.FC<EwayPartBModalProps> = ({ row, defaultStateCode = 29, onClose, onUpdated }) => {
  const [newVehicleNo, setNewVehicleNo] = useState('');
  const [vehicleType, setVehicleType] = useState<'R' | 'O'>('R');
  const [fromPlace, setFromPlace] = useState('');
  const [fromState, setFromState] = useState(String(defaultStateCode));
  const [reasonCode, setReasonCode] = useState<PartBReasonCode>('1');
  const [reasonRem, setReasonRem] = useState('');
  const [transMode, setTransMode] = useState<'1' | '2' | '3' | '4'>('1');
  const [transDocNo, setTransDocNo] = useState('');
  const [transDocDate, setTransDocDate] = useState(new Date().toISOString().slice(0, 10));
  const [history, setHistory] = useState<EwayPartBHistoryRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!row) return;
    setError(null);
    setNewVehicleNo(row.vehicleNumber || '');
    void ewayCenterService.listPartBHistory(row.voucherId).then(setHistory).catch(() => setHistory([]));
  }, [row]);

  if (!row) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await ewayCenterService.generatePartBUpdate({
        voucherId: row.voucherId,
        ewayBillNo: row.ewayBillNo || undefined,
        newVehicleNo,
        vehicleType,
        fromPlace,
        fromState: Number(fromState),
        reasonCode,
        reasonRem,
        transMode,
        transDocNo: transDocNo || undefined,
        transDocDate: transDocDate || undefined
      });
      await saveTextFileWithPicker({
        suggestedFileName: res.fileName,
        content: res.jsonText,
        category: 'gst_returns',
        mimeType: 'application/json',
        title: 'Save Part-B Vehicle Update JSON',
        filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }]
      });
      onUpdated(`Generated & saved Part-B vehicle update (${res.fileName}).`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-x-0 inset-y-0 z-50 bg-overlay/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Part-B Vehicle Update">
      <div className="bg-surface border border-line rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <div className="flex items-center gap-2 font-bold text-fg text-sm">
            <Truck className="w-4 h-4 text-accent" />
            <span>Update Vehicle (Part-B) — EWB {row.ewayBillNo || row.voucherNumber}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Part-B modal" className="p-1 rounded hover:bg-app text-fg-secondary">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3 overflow-auto text-xs">
          {error && <div role="alert" className="p-2 rounded bg-danger/10 border border-danger/40 text-danger font-medium">{error}</div>}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-fg-secondary font-medium mb-1">New Vehicle No *</label>
              <input type="text" required value={newVehicleNo} onChange={(e) => setNewVehicleNo(e.target.value.toUpperCase())} placeholder="KA16CD9876" className="w-full bg-app border border-line rounded px-2 py-1.5 font-mono text-fg uppercase" />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Vehicle Type</label>
              <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as 'R' | 'O')} className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg">
                <option value="R">R - Regular</option>
                <option value="O">O - Over-Dimensional (ODC)</option>
              </select>
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Transport Mode</label>
              <select value={transMode} onChange={(e) => setTransMode(e.target.value as '1' | '2' | '3' | '4')} className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg">
                <option value="1">1 - Road</option>
                <option value="2">2 - Rail</option>
                <option value="3">3 - Air</option>
                <option value="4">4 - Ship</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Place of Change *</label>
              <input type="text" required value={fromPlace} onChange={(e) => setFromPlace(e.target.value)} placeholder="e.g. Hubballi" className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg" />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">State Code (2-digit) *</label>
              <input type="number" required min={1} max={99} value={fromState} onChange={(e) => setFromState(e.target.value)} className="w-full bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Reason *</label>
              <select value={reasonCode} onChange={(e) => setReasonCode(e.target.value as PartBReasonCode)} className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg">
                <option value="1">1 - Due to Break Down</option>
                <option value="2">2 - Due to Transshipment</option>
                <option value="3">3 - Others</option>
                <option value="4">4 - First Time</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Reason Remarks</label>
              <input type="text" value={reasonRem} onChange={(e) => setReasonRem(e.target.value)} placeholder="Short remark" className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg" />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">LR / Transport Doc No</label>
              <input type="text" value={transDocNo} onChange={(e) => setTransDocNo(e.target.value)} className="w-full bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Doc Date</label>
              <input type="date" value={transDocDate} onChange={(e) => setTransDocDate(e.target.value)} className="w-full bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-app border border-line text-fg-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent text-accent-fg font-semibold disabled:opacity-40">
              <Download className="w-3.5 h-3.5" />
              <span>{saving ? 'Generating…' : 'Generate Part-B JSON'}</span>
            </button>
          </div>

          {history.length > 0 && (
            <div className="pt-3 border-t border-line space-y-1.5">
              <div className="font-bold text-fg-secondary">Previous Part-B Vehicle Updates</div>
              <ul className="space-y-1">
                {history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between bg-app border border-line rounded px-2.5 py-1.5">
                    <span className="font-mono text-fg">{h.oldVehicleNo || '—'} → <strong>{h.newVehicleNo}</strong> ({h.fromPlace})</span>
                    <span className="text-fg-muted font-mono">{h.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
