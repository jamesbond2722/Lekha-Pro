import React from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { VoucherType } from '../../types';

export interface PluginApplyActionSpec {
  label?: string;
  voucherType?: VoucherType;
  partyKey?: string;
  amountKey?: string;
  dateKey?: string;
  narrationKey?: string;
}

export function extractApplyActionSpec(payloadJson: string): PluginApplyActionSpec | null {
  try {
    const parsed = JSON.parse(payloadJson) as { payload?: { applyAction?: PluginApplyActionSpec } };
    return parsed.payload?.applyAction ?? null;
  } catch {
    return null;
  }
}

function pickField(row: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') return row[k];
  }
  return undefined;
}

export function isRowActionable(row: Record<string, unknown>, spec: PluginApplyActionSpec | null): boolean {
  if (row.voucher_id) return true;
  const amt = pickField(row, [spec?.amountKey || '', 'diff_paise', 'amount_paise', 'net_paise', 'balance_paise', 'amount'].filter(Boolean));
  const party = pickField(row, [spec?.partyKey || '', 'party_id', 'ledger_id', 'party_name', 'ledger_name', 'party'].filter(Boolean));
  return Boolean(amt !== undefined || party !== undefined);
}

export const PluginRowActionCell: React.FC<{
  row: Record<string, unknown>;
  spec: PluginApplyActionSpec | null;
  pluginName: string;
}> = ({ row, spec, pluginName }) => {
  const { openVoucherModal, ledgers, vouchers } = useApp();

  const voucherId = row.voucher_id ? String(row.voucher_id) : '';
  const rawAmt = pickField(row, [spec?.amountKey || '', 'diff_paise', 'amount_paise', 'net_paise', 'balance_paise', 'amount'].filter(Boolean));
  const amountPaise = typeof rawAmt === 'number'
    ? Math.abs(Math.round(rawAmt))
    : Math.abs(Math.round(Number(rawAmt || 0) * (String(spec?.amountKey || '').includes('paise') ? 1 : 100)));

  const rawPartyId = pickField(row, ['party_id', 'ledger_id']);
  const rawPartyName = String(pickField(row, [spec?.partyKey || '', 'party_name', 'ledger_name', 'party', 'name'].filter(Boolean)) || '');
  const matchedLedger = rawPartyId
    ? ledgers.find((l) => l.id === String(rawPartyId))
    : ledgers.find((l) => l.name.toLowerCase() === rawPartyName.toLowerCase());

  const rawVType = String(pickField(row, ['voucher_type']) || spec?.voucherType || 'Journal') as VoucherType;
  const narration = String(pickField(row, [spec?.narrationKey || '', 'narration', 'description', 'remarks'].filter(Boolean)) || `Applied from plugin: ${pluginName}`);

  const handleApply = () => {
    if (voucherId) {
      const existing = vouchers.find((v) => v.id === voucherId);
      openVoucherModal(rawVType || 'Journal', existing);
      return;
    }
    const entries = matchedLedger && amountPaise > 0
      ? [
          {
            id: 'plugin_dr',
            ledgerId: matchedLedger.id,
            ledgerName: matchedLedger.name,
            type: 'Dr' as const,
            amountPaise,
          },
          {
            id: 'plugin_cr',
            ledgerId: '',
            ledgerName: '',
            type: 'Cr' as const,
            amountPaise,
          },
        ]
      : undefined;
    openVoucherModal(rawVType, undefined, {
      partyLedgerId: matchedLedger?.id || '',
      referenceNo: narration.slice(0, 40),
      entries,
    });
  };

  if (voucherId) {
    return (
      <button
        type="button"
        tabIndex={-1}
        onClick={handleApply}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-line bg-surface-subtle hover:border-accent text-[11px] font-medium text-accent"
      >
        <ExternalLink size={11} /> View
      </button>
    );
  }

  if (!isRowActionable(row, spec)) return <span className="text-fg-muted text-[11px]">-</span>;

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={handleApply}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent text-accent-fg hover:opacity-90 text-[11px] font-semibold"
    >
      <CheckCircle2 size={11} /> {spec?.label || 'Pass Entry / Fix'}
    </button>
  );
};
