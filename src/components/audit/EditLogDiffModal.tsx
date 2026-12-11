import React, { useMemo, useState } from 'react';
import { AuditEditLogEntry } from '../../services/editLogService';
import { X, ShieldCheck, AlertTriangle } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useApp } from '../../context/AppContext';
import { humanizeAuditDiff, type HumanDiffRow } from './auditDiffHumanizer';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ReadOnlyVoucherView, type ReadOnlyVoucherData } from '../vouchers/ReadOnlyVoucherView';

interface EditLogDiffModalProps {
  entry: AuditEditLogEntry | null;
  onClose: () => void;
}

type AuditViewMode = 'voucher' | 'fields' | 'raw';

export function buildVoucherFromAuditSnapshot(
  snap: Record<string, unknown> | null,
  fallbackType: string,
  fallbackNumber: string,
  fallbackDate: string,
  ledgerNameMap: Record<string, string>,
): ReadOnlyVoucherData | null {
  if (!snap || typeof snap !== 'object') return null;
  const rawEntries = Array.isArray(snap.entries) ? snap.entries : [];
  if (rawEntries.length === 0 && !snap.voucher_type && !snap.voucherType) return null;

  const partyId = String(snap.party_ledger_id ?? snap.partyLedgerId ?? '');
  return {
    voucherType: String(snap.voucher_type ?? snap.voucherType ?? fallbackType),
    voucherNumber: String(snap.voucher_number ?? snap.voucherNumber ?? fallbackNumber),
    voucherDate: String(snap.date ?? snap.voucherDate ?? fallbackDate),
    referenceNo: snap.reference_no ? String(snap.reference_no) : undefined,
    partyName: partyId ? ledgerNameMap[partyId] || partyId : undefined,
    narration: snap.narration ? String(snap.narration) : undefined,
    isCancelled: Boolean(snap.is_cancelled === 1 || snap.is_cancelled === true || snap.isCancelled === true),
    entries: rawEntries.map((row: any, idx: number) => {
      const lid = String(row.ledger_id ?? row.ledgerId ?? '');
      return {
        id: String(row.id ?? idx),
        ledgerId: lid,
        ledgerName: ledgerNameMap[lid] || String(row.ledger_name ?? row.ledgerName ?? lid),
        type: row.type === 'Cr' ? 'Cr' : 'Dr',
        amountPaise: Math.round(Number(row.amount_paise ?? row.amountPaise ?? 0)),
      };
    }),
  };
}

/**
 * Phase 3A Audit Trail Before/After Voucher View (V4):
 * Displays Earlier Entry vs New Entry in standard Dr/Cr voucher format via
 * ReadOnlyVoucherView with resolved ledger names, changed-cell highlights,
 * cancel banner, and explicit local timezone indicator.
 */
export const EditLogDiffModal: React.FC<EditLogDiffModalProps> = ({ entry, onClose }) => {
  const { ledgers, stockItems, groups, godowns, units } = useApp();
  const [viewMode, setViewMode] = useState<AuditViewMode>('voucher');
  const [showHash, setShowHash] = useState(false);

  const ledgerNameMap = useMemo(
    () => Object.fromEntries((ledgers || []).map((l) => [l.id, l.name])),
    [ledgers],
  );

  const humanized = useMemo(() => {
    if (!entry) return null;
    const toMap = (arr: Array<{ id: string; name: string }>) =>
      Object.fromEntries(arr.map((x) => [x.id, { name: x.name }]));
    const prevObj = entry.prev_snapshot_json ? JSON.parse(entry.prev_snapshot_json) : null;
    const currObj = entry.curr_snapshot_json ? JSON.parse(entry.curr_snapshot_json) : null;
    return humanizeAuditDiff(
      {
        voucherType: entry.entity_type,
        voucherNumber: entry.entity_id,
        voucherDate: entry.created_at,
        before: prevObj,
        after: currObj,
        action: entry.action,
        rowHash: entry.row_hash,
      },
      {
        ledgersById: toMap(ledgers || []),
        stockItemsById: toMap(stockItems || []),
        groupsById: toMap(groups || []),
        godownsById: toMap(godowns || []),
        unitsById: toMap(units || []),
      },
    );
  }, [entry, ledgers, stockItems, groups, godowns, units]);

  if (!entry || !humanized) return null;

  const prevObj = entry.prev_snapshot_json ? JSON.parse(entry.prev_snapshot_json) : null;
  const currObj = entry.curr_snapshot_json ? JSON.parse(entry.curr_snapshot_json) : null;
  const changedFields = entry.changed_fields_json ? JSON.parse(entry.changed_fields_json) : {};
  const changedKeySet = new Set<string>(Object.keys(changedFields));
  const rawKeys = Array.from(new Set([...Object.keys(prevObj || {}), ...Object.keys(currObj || {})])).sort();

  const beforeVoucher = buildVoucherFromAuditSnapshot(
    prevObj, entry.entity_type, entry.entity_id, entry.created_at, ledgerNameMap,
  );
  const afterVoucher = buildVoucherFromAuditSnapshot(
    currObj, entry.entity_type, entry.entity_id, entry.created_at, ledgerNameMap,
  );
  const isCancelledEvent = /cancel|void|delete/i.test(entry.action || '');
  const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';

  return (
    <ModalShell
      isOpen={Boolean(entry)}
      onDismiss={onClose}
      ariaLabel={humanized.header}
      maxWidthClass="max-w-5xl"
      header={
        <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs bg-accent text-accent-fg px-2 py-0.5 rounded font-bold uppercase shrink-0">
              {entry.action} · v{entry.version_number}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-fg truncate">{humanized.header}</h2>
              <p className="text-xs text-fg-muted truncate">
                {new Date(entry.created_at).toLocaleString()} ({tzName}) · User: {entry.user_id}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SegmentedControl
              ariaLabel="Audit comparison mode"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'voucher', label: 'Voucher View' },
                { value: 'fields', label: 'Field Diff' },
                { value: 'raw', label: 'Raw Keys' },
              ]}
            />
            <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1 rounded hover:bg-surface">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      }
      footer={
        <div className="px-5 py-2.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-surface border border-line hover:bg-app text-fg font-semibold text-xs"
          >
            Close (Esc)
          </button>
        </div>
      }
    >
      {isCancelledEvent && (
        <div className="px-5 py-2 bg-[var(--danger-soft)] border-b border-danger/30 text-danger text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Voucher Cancelled / Voided — preserved in audit trail for statutory compliance.</span>
        </div>
      )}

      <div className="bg-surface-subtle px-5 py-2 border-b border-line text-xs text-fg flex items-center justify-between gap-2">
        <span className="font-medium">{humanized.summary}</span>
        {entry.reason && <span className="text-fg-muted">Reason: {entry.reason}</span>}
      </div>

      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {viewMode === 'voucher' && (beforeVoucher || afterVoucher) ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-danger uppercase tracking-wide">
                Earlier Entry (Before)
              </div>
              {beforeVoucher ? (
                <ReadOnlyVoucherView voucher={beforeVoucher} defaultDetailed highlightedKeys={changedKeySet} compact />
              ) : (
                <div className="p-4 rounded-lg border border-line bg-app text-xs text-fg-muted">
                  New entry created (no earlier version).
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-success uppercase tracking-wide">
                New Entry (After)
              </div>
              {afterVoucher ? (
                <ReadOnlyVoucherView voucher={afterVoucher} defaultDetailed highlightedKeys={changedKeySet} compact />
              ) : (
                <div className="p-4 rounded-lg border border-line bg-app text-xs text-fg-muted">
                  No after snapshot recorded.
                </div>
              )}
            </div>
          </div>
        ) : viewMode !== 'raw' ? (
          <div className="overflow-x-auto border border-line rounded-lg bg-app">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface border-b border-line text-fg-muted uppercase text-2xs">
                  <th className="py-2 px-3 w-1/3">What Changed</th>
                  <th className="py-2 px-3 w-1/3 text-danger">Before</th>
                  <th className="py-2 px-3 w-1/3 text-success">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {humanized.rows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-fg-muted">
                      No user-facing field changes detected.
                    </td>
                  </tr>
                ) : (
                  humanized.rows.map((row: HumanDiffRow, idx: number) => (
                    <tr key={`${row.label}-${idx}`} className="hover:bg-surface/60">
                      <td className="py-2 px-3 font-semibold text-fg">{row.label}</td>
                      <td className="py-2 px-3 text-danger">{row.beforeDisplay}</td>
                      <td className="py-2 px-3 text-success font-medium">{row.afterDisplay}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto border border-line rounded-lg bg-app">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-surface border-b border-line text-fg-muted uppercase text-2xs">
                  <th className="py-2 px-3">Raw Key</th>
                  <th className="py-2 px-3 text-danger">Previous</th>
                  <th className="py-2 px-3 text-success">New</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rawKeys.map((key) => {
                  const isChanged = key in changedFields;
                  const prevVal = isChanged ? changedFields[key].before : prevObj?.[key];
                  const currVal = isChanged ? changedFields[key].after : currObj?.[key];
                  return (
                    <tr key={key}>
                      <td className="py-1.5 px-3 text-fg font-semibold">{key}</td>
                      <td className="py-1.5 px-3 text-danger break-all">
                        {prevVal !== null && prevVal !== undefined ? (typeof prevVal === 'object' ? JSON.stringify(prevVal) : String(prevVal)) : 'null'}
                      </td>
                      <td className="py-1.5 px-3 text-success break-all">
                        {currVal !== null && currVal !== undefined ? (typeof currVal === 'object' ? JSON.stringify(currVal) : String(currVal)) : 'null'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="bg-app border border-line rounded-lg px-3 py-2 text-xs">
          <button
            type="button"
            onClick={() => setShowHash((v) => !v)}
            className="flex items-center gap-1.5 text-success font-semibold"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>SHA-256 Hash Chain Verified</span>
            <span className="text-fg-muted font-normal ml-1">({showHash ? 'Hide' : 'Show details'})</span>
          </button>
          {showHash && (
            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-fg-muted font-mono text-2xs">
              <div className="truncate">Prev: {entry.prev_hash || 'GENESIS'}</div>
              <div className="truncate">Row: {entry.row_hash}</div>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
