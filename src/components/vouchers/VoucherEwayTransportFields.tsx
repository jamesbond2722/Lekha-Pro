import React, { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';
import { gstService } from '../../services/gstService';
import {
  validateEwayDistanceKm,
  validateIndianVehicleNumber,
  validateTransporterId
} from '../../shared/ewayTransportValidator';
import type { VoucherFormReturn } from './useVoucherForm';

interface VoucherEwayTransportFieldsProps {
  form: VoucherFormReturn;
  onSaved?: (msg: string) => void;
  onError?: (msg: string) => void;
}

export const VoucherEwayTransportFields: React.FC<VoucherEwayTransportFieldsProps> = ({
  form,
  onSaved,
  onError
}) => {
  const existing = form.editingVoucherId
    ? form.vouchers?.find((v) => v.id === form.editingVoucherId)
    : undefined;

  const [transporterName, setTransporterName] = useState(existing?.transporterName || '');
  const [transportMode, setTransportMode] = useState<'1' | '2' | '3' | '4'>(existing?.transportMode || '1');
  const [vehicleType, setVehicleType] = useState<'R' | 'O'>(existing?.vehicleType || 'R');
  const [transportDocNo, setTransportDocNo] = useState(existing?.transportDocNo || '');
  const [transportDocDate, setTransportDocDate] = useState(existing?.transportDocDate || '');
  const [saving, setSaving] = useState(false);

  const distError = useMemo(() => {
    if (!form.distanceKm) return 'Required for E-Way Bill (no default)';
    const res = validateEwayDistanceKm(form.distanceKm);
    return res.valid ? null : res.error || null;
  }, [form.distanceKm]);

  const vehError = useMemo(() => {
    if (!form.vehicleNumber) return null;
    const res = validateIndianVehicleNumber(form.vehicleNumber);
    return res.valid ? null : res.error || null;
  }, [form.vehicleNumber]);

  const transIdError = useMemo(() => {
    if (!form.transporterId) return null;
    const res = validateTransporterId(form.transporterId);
    return res.valid ? null : res.error || null;
  }, [form.transporterId]);

  const handleSaveTransport = async () => {
    if (!form.editingVoucherId) return;
    setSaving(true);
    try {
      await gstService.saveEwayTransport({
        voucherId: form.editingVoucherId,
        transporterId: form.transporterId || null,
        transporterName: transporterName || null,
        transportMode,
        vehicleNumber: form.vehicleNumber || null,
        vehicleType,
        transportDocNo: transportDocNo || null,
        transportDocDate: transportDocDate || null,
        distanceKm: form.distanceKm ? Number(form.distanceKm) : null
      });
      onSaved?.('Transport details saved to SQLite and linked to E-Way Bill & E-Invoice.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pt-2.5 border-t border-line space-y-2.5">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Transporter Name</label>
          <input
            type="text"
            aria-label="Transporter name"
            placeholder="e.g. VRL Logistics Ltd"
            value={transporterName}
            onChange={(e) => setTransporterName(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1 text-fg"
          />
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Transporter ID / GSTIN</label>
          <input
            type="text"
            aria-label="Transporter ID or GSTIN"
            placeholder="15-char GSTIN / 88..."
            value={form.transporterId || ''}
            onChange={(e) => form.setTransporterId?.(e.target.value.toUpperCase())}
            className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg uppercase"
          />
          {transIdError && <p className="text-danger mt-0.5">{transIdError}</p>}
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Transport Mode</label>
          <select
            aria-label="Transport mode"
            value={transportMode}
            onChange={(e) => setTransportMode(e.target.value as '1' | '2' | '3' | '4')}
            className="w-full bg-app border border-line rounded px-2 py-1 text-fg"
          >
            <option value="1">1 - Road</option>
            <option value="2">2 - Rail</option>
            <option value="3">3 - Air</option>
            <option value="4">4 - Ship</option>
          </select>
        </div>
        <div>
          <label className="block text-fg-muted font-mono mb-1">Distance (km) *</label>
          <NumericTextInput
            allowDecimal={false}
            aria-label="Dispatch distance km"
            placeholder="Type exact km"
            value={form.distanceKm || ''}
            onChange={(e) => form.setDistanceKm?.(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
          />
          {distError && <p className="text-danger mt-0.5">{distError}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-fg-muted font-mono mb-1">Vehicle No</label>
          <input
            type="text"
            aria-label="Vehicle number"
            placeholder="e.g. KA01AB1234"
            value={form.vehicleNumber || ''}
            onChange={(e) => form.setVehicleNumber?.(e.target.value.toUpperCase())}
            className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg uppercase"
          />
          {vehError && <p className="text-danger mt-0.5">{vehError}</p>}
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Vehicle Type</label>
          <select
            aria-label="Vehicle type"
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as 'R' | 'O')}
            className="w-full bg-app border border-line rounded px-2 py-1 text-fg"
          >
            <option value="R">R - Regular</option>
            <option value="O">O - Over-Dimensional (ODC)</option>
          </select>
        </div>
        <div>
          <label className="block text-fg-muted font-mono mb-1">LR / RR / Airway No</label>
          <input
            type="text"
            aria-label="Transport document number"
            placeholder="Doc / LR No"
            value={transportDocNo}
            onChange={(e) => setTransportDocNo(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
          />
        </div>
        <div>
          <label className="block text-fg-muted font-mono mb-1">Transport Doc Date</label>
          <input
            type="date"
            aria-label="Transport document date"
            value={transportDocDate}
            onChange={(e) => setTransportDocDate(e.target.value)}
            className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label className="block text-fg-muted font-mono mb-1">E-Way Bill No</label>
            <input
              type="text"
              aria-label="E-Way bill number"
              placeholder="12-digit EWB No"
              value={form.ewayBillNo || ''}
              onChange={(e) => form.setEwayBillNo?.(e.target.value)}
              className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
            />
          </div>
          {form.editingVoucherId && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveTransport()}
              title="Save transport details for both E-Way Bill and E-Invoice"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-accent text-accent-fg font-semibold disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
