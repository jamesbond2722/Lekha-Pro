import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Plus, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import type { VoucherType } from '../../types';
import { VOUCHER_TYPE_FEATURE_KEY } from '../../shared/voucherTypeFeatures';
import {
  fetchFeatureFlags,
  fetchFeatureDefinitions,
  updateFeatureFlag,
  type FeatureFlagRecord
} from '../../services/featureService';
import { insertEditLogEntry } from '../../services/editLogService';
import { pushToast } from '../../services/notificationStore';
import { useTranslation } from '../../i18n/LanguageContext';

export interface VoucherTypeGroup {
  title: string;
  hint: string;
  types: VoucherType[];
}

export const VOUCHER_TYPE_GROUPS: VoucherTypeGroup[] = [
  {
    title: 'Core Accounting',
    hint: 'Daily billing, collections, payments, bank & adjustments',
    types: ['Sales', 'Purchase', 'Receipt', 'Payment', 'Contra', 'Journal', 'Credit Note', 'Debit Note', 'Sales Return', 'Purchase Return']
  },
  {
    title: 'Stock & Dispatch',
    hint: 'Godown transfers, stock-take, challans, rejections & job-work',
    types: ['Stock Journal', 'Physical Stock', 'Delivery Note', 'Receipt Note', 'Rejections In', 'Rejections Out', 'Material In', 'Material Out']
  },
  {
    title: 'Orders & Pre-Sales',
    hint: 'Track pending customer/supplier orders before invoicing',
    types: ['Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice', 'Delivery Challan']
  },
  {
    title: 'Non-Accounting / Audit Scenarios',
    hint: 'Temporary memos, month-end reversing accruals & optional scenarios',
    types: ['Memorandum', 'Reversing Journal', 'Optional']
  }
];

interface VoucherTypeSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectType: (type: VoucherType) => void;
  onPassType?: (type: VoucherType) => void;
  onCreateCustomType?: (customName: string, baseType: VoucherType) => void;
  /** Heading text, for example 'Voucher Types (F10)'. */
  title?: string;
  /**
   * When true (used while passing a voucher), a type whose feature switch is off is greyed
   * with 'Turn on in Features'; clicking it turns the feature on and opens the type.
   * Reports leave this off because filtering by a type never needs the switch.
   */
  gateByFeatures?: boolean;
}

export const VoucherTypeSwitcherModal: React.FC<VoucherTypeSwitcherModalProps> = ({
  isOpen,
  onClose,
  onSelectType,
  onPassType,
  onCreateCustomType,
  title = 'Voucher Types',
  gateByFeatures = false
}) => {
  const { tr } = useTranslation();
  const [mode, setMode] = useState<'pass' | 'filter'>(onPassType ? 'pass' : 'filter');
  const [showCreate, setShowCreate] = useState(false);
  const [customName, setCustomName] = useState('');
  const [baseType, setBaseType] = useState<VoucherType>('Sales');
  const [flags, setFlags] = useState<Record<string, FeatureFlagRecord> | null>(null);
  const [busyType, setBusyType] = useState<VoucherType | null>(null);
  const [featureError, setFeatureError] = useState<string | null>(null);

  const loadFlags = useCallback(() => {
    fetchFeatureFlags().then(setFlags);
  }, []);

  useEffect(() => {
    if (!isOpen || !gateByFeatures) return;
    setFeatureError(null);
    loadFlags();
    window.addEventListener('lekhapro_features_changed', loadFlags);
    return () => window.removeEventListener('lekhapro_features_changed', loadFlags);
  }, [isOpen, gateByFeatures, loadFlags]);

  const isLocked = (vt: VoucherType): boolean => {
    if (!gateByFeatures || flags === null) return false;
    const key = VOUCHER_TYPE_FEATURE_KEY[vt];
    return key ? !(flags[key]?.enabled ?? false) : false;
  };

  const chooseType = async (vt: VoucherType) => {
    if (busyType) return;
    const key = VOUCHER_TYPE_FEATURE_KEY[vt];
    if (gateByFeatures && key && isLocked(vt)) {
      setBusyType(vt);
      setFeatureError(null);
      const defs = await fetchFeatureDefinitions();
      const label = defs.find((d) => d.key === key)?.label ?? key;
      const ok = await updateFeatureFlag(key, true, 'user');
      if (!ok) {
        setBusyType(null);
        setFeatureError(`Could not turn on "${label}". Open Features (F11) and switch it on there.`);
        return;
      }
      await insertEditLogEntry({
        entity_type: 'feature_flags',
        entity_id: key,
        action: 'SETTING',
        prev_snapshot: { enabled: false },
        curr_snapshot: { enabled: true },
        reason: `Turned on feature ${label} from the voucher type list (${vt})`
      });
      window.dispatchEvent(new Event('lekhapro_features_changed'));
      pushToast({ tone: 'info', title: `${label} turned on`, detail: `${vt} is ready to use.` });
      setBusyType(null);
    }
    if (mode === 'pass' && onPassType) onPassType(vt);
    else onSelectType(vt);
    onClose();
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onCreateCustomType?.(customName.trim(), baseType);
    setCustomName('');
    setShowCreate(false);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel={title}
      maxWidthClass="max-w-3xl"
      panelClassName="rounded-lg"
      header={
        <div className="px-4 py-3 bg-surface-subtle border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-fg text-sm">
            <Layers className="w-4 h-4 text-accent" />
            <span>{title}</span>
          </div>
          <div className="flex items-center gap-2">
            {onPassType && (
              <div className="inline-flex rounded border border-line bg-app p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMode('pass')}
                  className={`px-2 py-0.5 rounded font-semibold ${mode === 'pass' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'}`}
                >
                  Pass New Voucher
                </button>
                <button
                  type="button"
                  onClick={() => setMode('filter')}
                  className={`px-2 py-0.5 rounded font-semibold ${mode === 'filter' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'}`}
                >
                  Filter DayBook
                </button>
              </div>
            )}
            {onCreateCustomType && (
              <button type="button" onClick={() => setShowCreate((v) => !v)} className="lp-btn-secondary text-xs">
                <Plus className="w-3.5 h-3.5" />
                <span>Create Custom Type</span>
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close Voucher Types" className="p-1 rounded text-fg-muted hover:text-fg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      }
    >
      <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-sm">
        {showCreate && (
          <form onSubmit={handleCreate} className="p-3 rounded-lg bg-surface-alt border border-line flex flex-wrap items-end gap-2 text-xs">
            <label className="flex flex-col gap-1 flex-1 min-w-[180px]">
              <span className="text-fg-muted">Custom Voucher Name (e.g. Export Invoice)</span>
              <input type="text" value={customName} onChange={(e) => setCustomName(e.target.value)} className="lp-input text-xs" required />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-fg-muted">Inherits Accounting Rules From</span>
              <select value={baseType} onChange={(e) => setBaseType(e.target.value as VoucherType)} className="lp-input text-xs">
                <option value="Sales">Sales</option>
                <option value="Purchase">Purchase</option>
                <option value="Receipt">Receipt</option>
                <option value="Payment">Payment</option>
                <option value="Journal">Journal</option>
                <option value="Stock Journal">Stock Journal</option>
              </select>
            </label>
            <button type="submit" className="lp-btn-primary text-xs">Save Type</button>
          </form>
        )}

        {featureError && (
          <div role="alert" className="p-2 rounded border border-danger text-danger text-xs">{featureError}</div>
        )}

        {VOUCHER_TYPE_GROUPS.map((grp) => (
          <div key={grp.title} className="space-y-1.5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-accent">{grp.title}</div>
              <div className="text-xs text-fg-muted">{grp.hint}</div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {grp.types.map((vt) => {
                const locked = isLocked(vt);
                return (
                  <button
                    key={vt}
                    type="button"
                    disabled={busyType !== null}
                    data-locked={locked ? 'true' : undefined}
                    title={locked ? `${tr(vt)}: ${tr('Needs a company feature. Click to turn it on and open it.')}` : tr(vt)}
                    onClick={() => { void chooseType(vt); }}
                    className={`px-3 py-2 rounded-lg border text-left text-xs font-semibold transition ${
                      locked
                        ? 'border-dashed border-line bg-surface-subtle text-fg-muted opacity-70 hover:border-warning hover:opacity-100'
                        : 'border-line bg-surface hover:border-accent hover:bg-accent-soft text-fg'
                    }`}
                  >
                    <span className="block">{tr(vt)}</span>
                    {locked && (
                      <span className="block text-[10px] font-normal text-warning">
                        {busyType === vt ? tr('Turning on…') : tr('Turn on in Features')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};
