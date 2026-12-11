import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import React, { useState } from 'react';
import { Truck, Download } from 'lucide-react';
import { VoucherFormReturn } from './useVoucherForm';
import { gstService } from '../../services/gstService';
import { NumericTextInput } from '../common/inputs';

export const VoucherDispatchSection: React.FC<{ form: VoucherFormReturn }> = ({ form }) => {
  const [expanded, setExpanded] = useState(
    Boolean(form.transporterId || form.vehicleNumber || form.ewayBillNo)
  );

  const handleDownloadEwayJson = async () => {
    if (!form.editingVoucherId) return;
    const json = await gstService.generateEwayBill(form.editingVoucherId);
    await saveTextFileWithPicker({
      suggestedFileName: `EWayBill_${form.voucherNumber || form.editingVoucherId}.json`,
      content: JSON.stringify(json, null, 2),
      category: 'gst_returns',
      mimeType: 'application/json',
      title: 'Save E-Way Bill JSON',
      filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
    });
  };

  const handleDownloadEinvoiceJson = async () => {
    if (!form.editingVoucherId) return;
    const json = await gstService.generateEinvoice(form.editingVoucherId);
    await saveTextFileWithPicker({
      suggestedFileName: `eInvoice_${form.voucherNumber || form.editingVoucherId}.json`,
      content: JSON.stringify(json, null, 2),
      category: 'gst_returns',
      mimeType: 'application/json',
      title: 'Save E-Invoice JSON',
      filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
    });
  };

  return (
    <div className="bg-surface rounded-xl border border-line px-4 py-2.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 font-semibold text-fg-secondary hover:text-accent transition"
        >
          <Truck className="w-3.5 h-3.5 text-accent" />
          <span>E-Way Bill &amp; Dispatch / E-Invoice Details ({expanded ? 'Hide' : 'Add / Edit'})</span>
        </button>
        {form.editingVoucherId && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              tabIndex={-1}
              onClick={handleDownloadEinvoiceJson}
              className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export E-Invoice JSON</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={handleDownloadEwayJson}
              className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export E-Way JSON</span>
            </button>
          </div>
        )}
      </div>

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 mt-2 border-t border-line">
          <div>
            <label className="block text-fg-secondary font-medium mb-1">Transporter / LR No</label>
            <input
              type="text"
              aria-label="Transporter or LR number"
              placeholder="e.g. VRL Logistics / 29ABCDE1234F1Z5"
              value={form.transporterId || ''}
              onChange={(e) => form.setTransporterId?.(e.target.value)}
              className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
            />
          </div>
          <div>
            <label className="block text-fg-muted font-mono mb-1">Vehicle No</label>
            <input
              type="text"
              aria-label="Vehicle number"
              placeholder="e.g. KA01AB1234"
              value={form.vehicleNumber || ''}
              onChange={(e) => form.setVehicleNumber?.(e.target.value)}
              className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg uppercase"
            />
          </div>
          <div>
            <label className="block text-fg-muted font-mono mb-1">Approx Distance (km)</label>
            <NumericTextInput
              allowDecimal={false}
              aria-label="Dispatch distance km"
              placeholder="50"
              value={form.distanceKm || ''}
              onChange={(e) => form.setDistanceKm?.(e.target.value)}
              className="w-full bg-app border border-line rounded px-2 py-1 font-mono text-fg"
            />
          </div>
          <div>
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
        </div>
      )}
    </div>
  );
};
