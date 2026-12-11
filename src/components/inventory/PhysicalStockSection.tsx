import React, { useEffect, useState } from 'react';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import { formatQty, parseQty } from '../../utils/formatters';
import type { PhysicalStockCountRecord } from '../../../electron/engine/inventory/types';
import { ClipboardCheck, RefreshCw, Save } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

interface CountRow {
  itemId: string;
  itemName: string;
  unitSymbol: string;
  systemQtyMilli: number;
}

type ReasonCode = 'counting_error' | 'damage' | 'expiry' | 'theft' | 'normal_loss' | 'other';

interface PhysicalStockSectionProps {
  godowns: Array<{ id: string; name: string }>;
  stockItems: Array<{ id: string; name: string }>;
  currentDate: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
  onChanged: () => Promise<void>;
}

export const PhysicalStockSection: React.FC<PhysicalStockSectionProps> = ({
  godowns,
  stockItems,
  currentDate,
  onStatus,
  onError,
  onChanged
}) => {
  const [selectedGodownId, setSelectedGodownId] = useState(godowns[0]?.id || 'godown_main');
  const [sheet, setSheet] = useState<CountRow[]>([]);
  const [countedMap, setCountedMap] = useState<Record<string, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, ReasonCode>>({});
  const [discrepancies, setDiscrepancies] = useState<PhysicalStockCountRecord[]>([]);
  const [verifiedBy, setVerifiedBy] = useState('');
  const [autoAdjust, setAutoAdjust] = useState(true);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (godowns.length > 0 && !godowns.some((g) => g.id === selectedGodownId)) {
      setSelectedGodownId(godowns[0].id);
    }
  }, [godowns, selectedGodownId]);

  const loadData = async () => {
    if (!selectedGodownId) return;
    setLoading(true);
    try {
      const [rows, hist] = await Promise.all([
        inventoryAdvancedService.generateCountSheet(selectedGodownId).catch(() => []),
        inventoryAdvancedService.getPhysicalDiscrepancies({ godownId: selectedGodownId }).catch(() => [])
      ]);
      setSheet(rows || []);
      setDiscrepancies(hist || []);
      const initial: Record<string, string> = {};
      (rows || []).forEach((r) => {
        initial[r.itemId] = (r.systemQtyMilli / 1000).toString();
      });
      setCountedMap(initial);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [selectedGodownId]);

  const handleSaveRow = async (row: CountRow) => {
    setSavingId(row.itemId);
    onError('');
    try {
      const physicalMilli = parseQty(countedMap[row.itemId] ?? '0');
      const res = await inventoryAdvancedService.recordPhysicalCount({
        godownId: selectedGodownId,
        itemId: row.itemId,
        countDate: currentDate,
        physicalQtyMilli: physicalMilli,
        reasonCode: reasonMap[row.itemId] || 'counting_error',
        verifiedBy: verifiedBy.trim() || undefined,
        autoCreateAdjustmentVoucher: autoAdjust
      });
      onStatus(
        res.adjustment_voucher_id
          ? `Recorded physical count for ${row.itemName} and posted adjustment voucher.`
          : `Recorded physical count for ${row.itemName}.`
      );
      await Promise.all([loadData(), onChanged()]);
    } catch (err: any) {
      onError(err?.message || 'Failed to record physical stock count.');
    } finally {
      setSavingId(null);
    }
  };

  const itemName = (id: string) => stockItems.find((s) => s.id === id)?.name || id;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3 rounded border border-line text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-accent" />
          <span className="font-bold text-accent uppercase font-mono">Physical Stock Verification</span>
          <select
            aria-label="Physical Count Godown"
            value={selectedGodownId}
            onChange={(e) => setSelectedGodownId(e.target.value)}
            className="bg-app border border-line px-2.5 py-1 rounded font-mono text-fg"
          >
            {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <button type="button" onClick={() => void loadData()}
            className="px-2.5 py-1 bg-app border border-line hover:border-accent rounded font-mono flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />
            <span>Load Count Sheet</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="Verified by (Name)"
            value={verifiedBy}
            onChange={(e) => setVerifiedBy(e.target.value)}
            className="bg-app border border-line px-2.5 py-1 rounded text-fg w-40"
          />
          <label className="flex items-center gap-1.5 text-fg cursor-pointer">
            <input type="checkbox" checked={autoAdjust} onChange={(e) => setAutoAdjust(e.target.checked)} />
            <span>Auto-post Adjustment Voucher</span>
          </label>
        </div>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5 border-r border-line">Stock Item</th>
              <th className="p-2.5 border-r border-line text-right w-28">Books Qty</th>
              <th className="p-2.5 border-r border-line text-right w-32">Physical Qty</th>
              <th className="p-2.5 border-r border-line text-right w-28">Variance</th>
              <th className="p-2.5 border-r border-line w-36">Reason</th>
              <th className="p-2.5 text-center w-28">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr><td colSpan={6} className="p-6 text-center text-fg-muted">Loading count sheet...</td></tr>
            ) : sheet.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-fg-muted">No active stock items found for physical count.</td></tr>
            ) : (
              sheet.map((row) => {
                const physMilli = parseQty(countedMap[row.itemId] ?? '0');
                const diffMilli = physMilli - row.systemQtyMilli;
                return (
                  <tr key={row.itemId}>
                    <td className="p-2.5 border-r border-line font-semibold">{row.itemName}</td>
                    <td className="p-2.5 border-r border-line text-right font-mono">{formatQty(row.systemQtyMilli)} {row.unitSymbol}</td>
                    <td className="p-2.5 border-r border-line text-right">
                      <NumericTextInput
                        maxDecimals={3}
                        aria-label={`Physical qty ${row.itemName}`}
                        value={countedMap[row.itemId] ?? ''}
                        onChange={(e) => setCountedMap((prev) => ({ ...prev, [row.itemId]: e.target.value }))}
                        className="w-24 bg-app border border-line px-2 py-1 rounded text-right font-mono text-fg"
                      />
                    </td>
                    <td className={`p-2.5 border-r border-line text-right font-mono font-bold ${
                      diffMilli === 0 ? 'text-success' : 'text-danger'
                    }`}>
                      {diffMilli > 0 ? `+${formatQty(diffMilli)}` : formatQty(diffMilli)}
                    </td>
                    <td className="p-2.5 border-r border-line">
                      <select
                        value={reasonMap[row.itemId] || 'counting_error'}
                        onChange={(e) => setReasonMap((prev) => ({ ...prev, [row.itemId]: e.target.value as ReasonCode }))}
                        className="w-full bg-app border border-line px-2 py-1 rounded text-fg"
                      >
                        <option value="counting_error">Counting Error</option>
                        <option value="damage">Damage</option>
                        <option value="expiry">Expiry</option>
                        <option value="normal_loss">Normal Loss</option>
                        <option value="theft">Theft / Pilferage</option>
                        <option value="other">Other</option>
                      </select>
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        disabled={savingId === row.itemId}
                        onClick={() => void handleSaveRow(row)}
                        className="px-2.5 py-1 bg-accent text-accent-fg font-bold rounded inline-flex items-center gap-1"
                      >
                        <Save className="w-3 h-3" />
                        <span>{savingId === row.itemId ? '...' : 'Verify'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <div className="px-4 py-2 border-b border-line text-xs font-bold text-accent uppercase font-mono">
          Recorded Discrepancy &amp; Adjustment History ({discrepancies.length})
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2">Date</th>
              <th className="p-2">Item</th>
              <th className="p-2 text-right">Books</th>
              <th className="p-2 text-right">Physical</th>
              <th className="p-2 text-right">Variance</th>
              <th className="p-2">Reason</th>
              <th className="p-2">Adjustment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {discrepancies.length === 0 ? (
              <tr><td colSpan={7} className="p-4 text-center text-fg-muted">No stock discrepancies logged for this godown yet.</td></tr>
            ) : (
              discrepancies.map((d) => (
                <tr key={d.id}>
                  <td className="p-2 font-mono">{d.count_date}</td>
                  <td className="p-2 font-semibold">{itemName(d.item_id)}</td>
                  <td className="p-2 text-right font-mono">{formatQty(d.system_qty_milli)}</td>
                  <td className="p-2 text-right font-mono">{formatQty(d.physical_qty_milli)}</td>
                  <td className="p-2 text-right font-mono font-bold text-danger">{formatQty(d.variance_qty_milli)}</td>
                  <td className="p-2 capitalize">{(d.reason_code || 'other').replace('_', ' ')}</td>
                  <td className="p-2 font-mono text-success">{d.adjustment_voucher_id ? 'Adjusted' : 'Logged only'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
