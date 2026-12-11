import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getDbBridge } from '../../services/dbBridge';
import { OptionRow } from '../reports/ReportF12OptionRow';
import { useTranslation } from '../../i18n/LanguageContext';

const COSTING_METHODS = [
  { value: 'FIFO', label: 'FIFO (First-In, First-Out)' },
  { value: 'LIFO', label: 'LIFO (Last-In, First-Out)' },
  { value: 'WEIGHTED_AVG', label: 'Weighted Average' },
  { value: 'LAST_PURCHASE', label: 'Last Purchase Rate' },
  { value: 'STANDARD', label: 'Standard Cost' },
  { value: 'AT_ZERO_COST', label: 'At Zero Cost' }
];

type NegativeMode = 'WARN' | 'BLOCK' | 'ALLOW';

export const InventoryPolicyCard: React.FC<{ onSaved: (msg: string) => void }> = ({ onSaved }) => {
  const { tr } = useTranslation();
  const { activeCompany, refreshData } = useApp();
  const [defaultMethod, setDefaultMethod] = useState(activeCompany?.defaultValuationMethod || 'FIFO');
  const [negativeMode, setNegativeMode] = useState<NegativeMode>(
    (activeCompany?.negativeStockMode as NegativeMode) || 'WARN'
  );
  const [saving, setSaving] = useState(false);

  const savePolicy = async (nextMethod: string, nextNeg: NegativeMode) => {
    setSaving(true);
    try {
      await getDbBridge()?.query('company:saveInventoryPolicy', {
        defaultValuationMethod: nextMethod,
        negativeStockMode: nextNeg
      });
      await refreshData();
      onSaved('Saved company inventory costing & stock control policy');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-1.5">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-subtle border-l-4 border-accent text-xs font-bold uppercase tracking-wider text-accent">
        <Package className="w-3.5 h-3.5" />
        <span>{tr('Inventory Costing & Negative Stock Policy')}</span>
      </div>

      <div className="space-y-1.5">
        <div className="px-3 py-2 rounded-lg border border-line bg-surface flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-bold text-fg">{tr('Default Stock Valuation Method')}</div>
            <div className="text-[11px] text-fg-muted">{tr('Used to value closing inventory in P&L & Balance Sheet (←/→ change)')}</div>
          </div>
          <select
            aria-label="Default Stock Valuation Method"
            disabled={saving}
            value={defaultMethod}
            onChange={(e) => {
              const v = e.target.value;
              setDefaultMethod(v);
              void savePolicy(v, negativeMode);
            }}
            className="bg-app border border-line rounded px-2.5 py-1 font-mono text-fg focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
          >
            {COSTING_METHODS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>

        <OptionRow<NegativeMode>
          label="Negative Stock on Sales / Issue"
          hint="What happens if sold stock quantity drops below zero"
          value={negativeMode}
          options={[
            { value: 'WARN', label: 'Warn & Ask' },
            { value: 'BLOCK', label: 'Block' },
            { value: 'ALLOW', label: 'Allow' }
          ]}
          onChange={(v) => {
            setNegativeMode(v);
            void savePolicy(defaultMethod, v);
          }}
        />
      </div>
    </section>
  );
};
