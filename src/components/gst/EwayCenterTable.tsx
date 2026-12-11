import React from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Flag, ShieldCheck } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { EwayCenterRow, EwayCenterTab } from '../../../electron/engine/gst/ewayCenterEngine';

interface EwayCenterTableProps {
  rows: EwayCenterRow[];
  tab: EwayCenterTab;
  selectedIds: Set<string>;
  onToggleRow: (voucherId: string) => void;
  onToggleAll: () => void;
  onOpenVoucher: (voucherId: string) => void;
  onMarkGenerated: (row: EwayCenterRow) => void;
  onMarkProblem: (row: EwayCenterRow) => void;
  onClearProblem: (row: EwayCenterRow) => void;
  onUpdateVehicle: (row: EwayCenterRow) => void;
}

export const EwayCenterTable: React.FC<EwayCenterTableProps> = ({
  rows,
  tab,
  selectedIds,
  onToggleRow,
  onToggleAll,
  onOpenVoucher,
  onMarkGenerated,
  onMarkProblem,
  onClearProblem,
  onUpdateVehicle
}) => {
  const readyRows = rows.filter((r) => r.readiness.ready);
  const allReadySelected = readyRows.length > 0 && readyRows.every((r) => selectedIds.has(r.voucherId));

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface p-8 text-center text-sm text-fg-muted">
        No documents in this E-Way Bill tab for the selected period.
      </div>
    );
  }

  return (
    <div className="overflow-auto rounded-xl border border-line bg-surface">
      <table className="w-full text-xs border-collapse">
        <thead className="bg-app border-b border-line text-fg-secondary">
          <tr>
            {tab === 'to_generate' && (
              <th className="p-2.5 w-8 text-center">
                <input
                  type="checkbox"
                  aria-label="Select all ready E-Way documents"
                  checked={allReadySelected}
                  onChange={onToggleAll}
                />
              </th>
            )}
            <th className="p-2.5 text-left">Date</th>
            <th className="p-2.5 text-left">Doc No & Type</th>
            <th className="p-2.5 text-left">Party</th>
            <th className="p-2.5 text-right">Value</th>
            <th className="p-2.5 text-left">Status / Details</th>
            <th className="p-2.5 text-left">EWB No / Validity</th>
            <th className="p-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isChecked = selectedIds.has(r.voucherId);
            return (
              <tr key={r.voucherId} className="border-b border-line/60 hover:bg-app/50">
                {tab === 'to_generate' && (
                  <td className="p-2.5 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.voucherNumber}`}
                      disabled={!r.readiness.ready}
                      checked={isChecked}
                      onChange={() => onToggleRow(r.voucherId)}
                    />
                  </td>
                )}
                <td className="p-2.5 font-mono text-fg-secondary whitespace-nowrap">{r.date}</td>
                <td className="p-2.5">
                  <div className="font-mono font-semibold text-fg">{r.voucherNumber}</div>
                  <div className="text-fg-muted">{r.voucherType}</div>
                </td>
                <td className="p-2.5">
                  <div className="font-medium text-fg">{r.partyName}</div>
                  {r.partyGstin && <div className="font-mono text-fg-muted">{r.partyGstin}</div>}
                </td>
                <td className="p-2.5 text-right font-mono font-semibold text-fg whitespace-nowrap">
                  {formatPaise(r.totalPaise)}
                </td>
                <td className="p-2.5">
                  {r.tab === 'problems' ? (
                    <span className="inline-flex items-center gap-1 text-danger font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{r.problemMsg || 'Marked as problem'}</span>
                    </span>
                  ) : r.readiness.ready ? (
                    <span className="inline-flex items-center gap-1 text-success font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Ready ({r.distanceKm} km{r.vehicleNumber ? ` • ${r.vehicleNumber}` : ''})</span>
                    </span>
                  ) : (
                    <div className="text-danger">
                      <div className="font-semibold">{r.readiness.problems.length} missing detail(s)</div>
                      <div className="text-fg-muted truncate max-w-xs">{r.readiness.problems[0]?.message}</div>
                    </div>
                  )}
                </td>
                <td className="p-2.5 font-mono">
                  {r.ewayBillNo ? (
                    <div>
                      <div className="font-semibold text-fg">{r.ewayBillNo}</div>
                      {r.ewayValidUpto && <div className="text-fg-muted">Valid: {r.ewayValidUpto.slice(0, 16).replace('T', ' ')}</div>}
                      {r.expiryReminderLabel && (
                        <div className={`font-semibold ${r.tab === 'expired' ? 'text-danger' : r.tab === 'expiring_soon' ? 'text-warning' : 'text-success'}`}>
                          {r.expiryReminderLabel}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-fg-muted">—</span>
                  )}
                </td>
                <td className="p-2.5 text-right whitespace-nowrap space-x-2">
                  <button
                    type="button"
                    onClick={() => onOpenVoucher(r.voucherId)}
                    className="inline-flex items-center gap-1 text-accent hover:underline font-semibold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{r.readiness.ready ? 'Open' : 'Fix'}</span>
                  </button>
                  {tab === 'to_generate' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onMarkGenerated(r)}
                        className="inline-flex items-center gap-1 text-success hover:underline font-semibold"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Mark Generated</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onMarkProblem(r)}
                        className="inline-flex items-center gap-1 text-danger hover:underline font-medium"
                      >
                        <Flag className="w-3 h-3" />
                        <span>Flag</span>
                      </button>
                    </>
                  )}
                  {(tab === 'active' || tab === 'expiring_soon') && r.ewayBillNo && (
                    <button
                      type="button"
                      onClick={() => onUpdateVehicle(r)}
                      className="text-accent hover:underline font-semibold"
                    >
                      Part-B Vehicle
                    </button>
                  )}
                  {tab === 'problems' && (
                    <button
                      type="button"
                      onClick={() => onClearProblem(r)}
                      className="text-accent hover:underline font-semibold"
                    >
                      Move to To Generate
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
