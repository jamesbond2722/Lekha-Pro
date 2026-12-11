/**
 * VoucherExportSection.tsx
 * ---------------------------------------------------------------------------
 * Batch 2 Task 2A UI: collapsible export section for Sales vouchers.
 *  - Auto-expands when party state is 96 (other country) or 97 (SEZ).
 *  - Selecting EXPWOP or SEZWOP forces line IGST = 0% while preserving
 *    taxable value in GSTR-1 6A/6B and GSTR-3B 3.1(b).
 *  - All non-data buttons tabIndex={-1}. Semantic tokens only.
 * ---------------------------------------------------------------------------
 */
import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ExportType } from '../../../shared/gstBatch2Types';
import { SmartDateInput } from '../common/SmartDateInput';

export interface VoucherExportSectionProps {
  exportType: ExportType | null;
  shippingBillNo: string | null;
  shippingBillDate: string | null;
  portCode: string | null;
  lutRef: string | null;
  partyStateCode: string | null;
  onChange: (patch: {
    exportType?: ExportType | null;
    shippingBillNo?: string | null;
    shippingBillDate?: string | null;
    portCode?: string | null;
    lutRef?: string | null;
  }) => void;
}

const EXPORT_LABELS: Record<ExportType, string> = {
  EXPWP: 'Export with Payment of IGST',
  EXPWOP: 'Export under LUT / Bond (Without Payment)',
  SEZWP: 'SEZ Supply with Payment of IGST',
  SEZWOP: 'SEZ Supply under LUT / Bond (Without Payment)',
  DEEMED_EXPORT: 'Deemed Export',
};

export const VoucherExportSection: React.FC<VoucherExportSectionProps> = ({
  exportType,
  shippingBillNo,
  shippingBillDate,
  portCode,
  lutRef,
  partyStateCode,
  onChange,
}) => {
  const isExportParty = partyStateCode === '96' || partyStateCode === '97';
  const [open, setOpen] = useState(isExportParty || exportType !== null);
  const isWithoutPayment = exportType === 'EXPWOP' || exportType === 'SEZWOP';

  return (
    <div className="border border-line rounded bg-surface">
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-2 py-1.5 text-left"
      >
        <span className="flex items-center gap-1 text-sm text-fg">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          Export / SEZ
          {exportType && (
            <span className="ml-2 px-1.5 py-0.5 text-[10px] text-accent bg-accent/10 rounded">
              {EXPORT_LABELS[exportType]}
            </span>
          )}
        </span>
        {isWithoutPayment && (
          <span className="text-[11px] text-warning">
            IGST = 0% (exported under LUT)
          </span>
        )}
      </button>

      {open && (
        <div className="p-2 border-t border-line grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="text-xs text-fg-muted">
            Export Type
            <select
              value={exportType ?? ''}
              onChange={(e) =>
                onChange({
                  exportType: (e.target.value || null) as ExportType | null,
                })
              }
              className="mt-0.5 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
            >
              <option value="">â€” none â€”</option>
              {(Object.keys(EXPORT_LABELS) as ExportType[]).map((k) => (
                <option key={k} value={k}>
                  {EXPORT_LABELS[k]}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-fg-muted">
            LUT Reference
            <input
              type="text"
              value={lutRef ?? ''}
              onChange={(e) => onChange({ lutRef: e.target.value || null })}
              placeholder="e.g. AD260324000001A"
              className="mt-0.5 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
            />
          </label>

          <label className="text-xs text-fg-muted">
            Shipping Bill No.
            <input
              type="text"
              value={shippingBillNo ?? ''}
              onChange={(e) => onChange({ shippingBillNo: e.target.value || null })}
              placeholder="e.g. 1234567"
              className="mt-0.5 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
            />
          </label>

          <label className="text-xs text-fg-muted">
            Shipping Bill Date
            <div className="mt-0.5">
              <SmartDateInput
                value={shippingBillDate ?? ''}
                onChange={(v) => onChange({ shippingBillDate: v || null })}
              />
            </div>
          </label>

          <label className="text-xs text-fg-muted">
            Port Code
            <input
              type="text"
              value={portCode ?? ''}
              onChange={(e) => onChange({ portCode: e.target.value || null })}
              placeholder="e.g. INBOM1"
              className="mt-0.5 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
            />
          </label>

          {isExportParty && !exportType && (
            <div className="sm:col-span-2 px-2 py-1 text-xs text-warning bg-warning/10 rounded">
              Party state code is {partyStateCode} (export / SEZ). Select an
              export type so GSTR-1 6A/6B and GSTR-3B 3.1(b) are populated.
            </div>
          )}

          {isWithoutPayment && !lutRef && (
            <div className="sm:col-span-2 px-2 py-1 text-xs text-warning bg-warning/10 rounded">
              Rule 96A: Without-payment exports must record the LUT reference.
              Missing LUT may attract IGST demand.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
