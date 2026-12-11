import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useTranslation } from '../../i18n/LanguageContext';
import type { FixedAssetLedgerScheduleRow } from '../../../electron/engine/fixedAssets/fixedAssetSource';

export interface LedgerMappingDraft {
  ledgerId: string;
  itBlockCode: string;
  itRateBp: number;
  booksMethod: 'SLM' | 'WDV' | 'NONE';
  booksRateBp: number;
  selected: boolean;
}

interface AssetLedgerMappingModalProps {
  rows: FixedAssetLedgerScheduleRow[];
  onClose: () => void;
  onSave: (updates: Array<Omit<LedgerMappingDraft, 'selected'>>) => Promise<void>;
}

const IT_BLOCK_OPTIONS = [
  { code: 'PLANT_15', label: 'Plant & Machinery (15%)', rateBp: 1500 },
  { code: 'COMPUTERS_40', label: 'Computers & Software (40%)', rateBp: 4000 },
  { code: 'FURNITURE_10', label: 'Furniture & Fittings (10%)', rateBp: 1000 },
  { code: 'BUILDINGS_10', label: 'Buildings (10%)', rateBp: 1000 },
  { code: 'INTANGIBLES_25', label: 'Intangible Assets (25%)', rateBp: 2500 },
  { code: 'LAND', label: 'Land — Non-Depreciable (0%)', rateBp: 0 },
  { code: 'CWIP', label: 'Capital Work-in-Progress (0%)', rateBp: 0 }
];

export const AssetLedgerMappingModal: React.FC<AssetLedgerMappingModalProps> = ({
  rows,
  onClose,
  onSave
}) => {
  const { tr } = useTranslation();
  const [activeIdx, setActiveIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<LedgerMappingDraft[]>(() =>
    rows.map((r) => ({
      ledgerId: r.ledgerId,
      itBlockCode: r.mapping.itBlockCode,
      itRateBp: r.mapping.itRateBp,
      booksMethod: r.mapping.booksMethod,
      booksRateBp: r.mapping.booksRateBp,
      selected: true
    }))
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => Math.min(drafts.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'SELECT' && (e.target as HTMLElement).tagName !== 'INPUT') {
      e.preventDefault();
      setDrafts((prev) =>
        prev.map((d, i) => (i === activeIdx ? { ...d, selected: !d.selected } : d))
      );
    }
  };

  const handleConfirm = async () => {
    setSaving(true);
    try {
      const chosen = drafts.filter((d) => d.selected).map(({ selected: _s, ...rest }) => rest);
      await onSave(chosen);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel={tr('Map Fixed Asset Ledgers')}
      maxWidthClass="max-w-3xl"
      header={
        <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-surface-subtle">
          <div>
            <h2 className="text-sm font-bold text-fg">{tr('Map Fixed-Asset Ledgers to Blocks & Books Class')}</h2>
            <p className="text-fg-muted text-xs">
              {tr('Use Up/Down arrows, Space to toggle row, and Enter to confirm all selected mappings.')}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-app text-fg-muted">
            <X className="w-4 h-4" />
          </button>
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-line bg-surface-subtle text-xs">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded bg-app border border-line text-fg-secondary">
            {tr('Cancel (Esc)')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleConfirm}
            className="px-4 py-1.5 rounded bg-accent text-accent-fg font-semibold flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? tr('Saving...') : tr('Confirm Mappings')}</span>
          </button>
        </div>
      }
    >
      <div onKeyDown={handleKeyDown} className="text-xs">
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted border-b border-line sticky top-0">
              <tr>
                <th className="p-2.5 w-8">{tr('Use')}</th>
                <th className="p-2.5">{tr('Ledger Name')}</th>
                <th className="p-2.5">{tr('Income-Tax Block')}</th>
                <th className="p-2.5">{tr('Books Method')}</th>
                <th className="p-2.5 text-right">{tr('Books Rate %')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {drafts.map((d, idx) => {
                const rowMeta = rows[idx];
                const isFocused = idx === activeIdx;
                return (
                  <tr
                    key={d.ledgerId}
                    onClick={() => setActiveIdx(idx)}
                    className={isFocused ? 'bg-accent-soft' : 'hover:bg-surface-subtle'}
                  >
                    <td className="p-2.5">
                      <input
                        type="checkbox"
                        checked={d.selected}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, selected: e.target.checked } : item))
                          )
                        }
                      />
                    </td>
                    <td className="p-2.5 font-medium text-fg">{rowMeta?.ledgerName}</td>
                    <td className="p-2.5">
                      <select
                        value={d.itBlockCode}
                        onChange={(e) => {
                          const opt = IT_BLOCK_OPTIONS.find((o) => o.code === e.target.value);
                          setDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, itBlockCode: e.target.value, itRateBp: opt ? opt.rateBp : item.itRateBp }
                                : item
                            )
                          );
                        }}
                        className="w-full bg-app border border-line rounded px-2 py-1 text-fg"
                      >
                        {IT_BLOCK_OPTIONS.map((o) => (
                          <option key={o.code} value={o.code}>{o.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">
                      <select
                        value={d.booksMethod}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, booksMethod: e.target.value as 'SLM' | 'WDV' | 'NONE' } : item
                            )
                          )
                        }
                        className="bg-app border border-line rounded px-2 py-1 text-fg"
                      >
                        <option value="WDV">WDV</option>
                        <option value="SLM">SLM</option>
                        <option value="NONE">None</option>
                      </select>
                    </td>
                    <td className="p-2.5 text-right">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={(d.booksRateBp / 100).toString()}
                        onChange={(e) => {
                          const bp = Math.round((parseFloat(e.target.value || '0') || 0) * 100);
                          setDrafts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, booksRateBp: bp } : item))
                          );
                        }}
                        className="w-20 text-right bg-app border border-line rounded px-2 py-1 font-num text-fg"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ModalShell>
  );
};
