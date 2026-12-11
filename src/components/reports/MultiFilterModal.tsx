import React, { useEffect, useState } from 'react';
import { Filter, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';
import { FilterModeTabs, type SmartFilterTab } from './FilterModeTabs';
import {
  EMPTY_MULTI_FILTER,
  NUMERIC_FILTER_FIELDS,
  type FilterFieldKey,
  type FilterOperator,
  type MultiFilterRule,
  type MultiFilterSpec
} from '../../shared/reportMultiFilter';

interface Props {
  isOpen: boolean;
  spec: MultiFilterSpec;
  onApply: (next: MultiFilterSpec) => void;
  onClose: () => void;
  fields?: Array<{ key: FilterFieldKey; label: string }>;
}

const DEFAULT_FIELDS: Array<{ key: FilterFieldKey; label: string }> = [
  { key: 'any', label: 'Any Text' },
  { key: 'particulars', label: 'Ledger / Party / Particulars' },
  { key: 'group', label: 'Group' },
  { key: 'voucherType', label: 'Voucher Type' },
  { key: 'voucherNo', label: 'Voucher Number' },
  { key: 'narration', label: 'Narration' },
  { key: 'amount', label: 'Amount (₹)' },
  { key: 'drCr', label: 'Dr / Cr' }
];

function createEmptyRule(defaultField: FilterFieldKey): MultiFilterRule {
  return {
    id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    field: defaultField,
    operator: defaultField === 'amount' ? 'gt' : 'contains',
    value: '',
    valueTo: ''
  };
}

export const MultiFilterModal: React.FC<Props> = ({
  isOpen,
  spec,
  onApply,
  onClose,
  fields = DEFAULT_FIELDS
}) => {
  const { tr } = useTranslation();
  const [filterTab, setFilterTab] = useState<SmartFilterTab>('multi');
  const [basicQuery, setBasicQuery] = useState('');
  const [draft, setDraft] = useState<MultiFilterSpec>(() => ({
    ...spec,
    rules: spec.rules.length > 0 ? spec.rules : [createEmptyRule(fields[0]?.key || 'particulars')]
  }));

  useEffect(() => {
    if (!isOpen) return;
    setDraft({
      ...spec,
      rules: spec.rules.length > 0 ? spec.rules : [createEmptyRule(fields[0]?.key || 'particulars')]
    });
    const anyRule = spec.rules.find((r) => r.field === 'any');
    setBasicQuery(anyRule?.value || '');
  }, [isOpen, spec, fields]);

  const applyAndClose = () => {
    if (filterTab === 'basic') {
      const q = basicQuery.trim();
      onApply(
        q
          ? { combinator: 'AND', quickText: '', hideZero: draft.hideZero, rules: [{ id: 'basic_any', field: 'any', operator: 'contains', value: q, valueTo: '' }] }
          : EMPTY_MULTI_FILTER
      );
      onClose();
      return;
    }
    onApply(draft);
    onClose();
  };

  if (!isOpen) return null;

  const handleValueKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyAndClose();
    }
  };

  const updateRule = (id: string, patch: Partial<MultiFilterRule>) => {
    setDraft((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => (r.id === id ? { ...r, ...patch } : r))
    }));
  };

  const handleFieldChange = (id: string, field: FilterFieldKey) => {
    updateRule(id, {
      field,
      operator: NUMERIC_FILTER_FIELDS.has(field) ? 'gt' : 'contains',
      value: field === 'drCr' ? 'Dr' : ''
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      onConfirm={applyAndClose}
      ariaLabel={tr('Smart Filter (Ctrl+F / Alt+F12)')}
      maxWidthClass="max-w-2xl"
      panelClassName="border-2 border-accent"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      keyHandlers={{
        F5: (e) => { e.preventDefault(); setFilterTab('basic'); return true; },
        F6: (e) => { e.preventDefault(); setFilterTab('multi'); return true; }
      }}
    >
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="bg-app px-4 py-3 border-b border-line flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider">
              {tr('Smart Report Filter (Ctrl+F / Alt+F12)')}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1" title="Close (Esc)">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto text-xs">
          <FilterModeTabs
            mode={filterTab}
            onModeChange={setFilterTab}
            basicQuery={basicQuery}
            onBasicQueryChange={setBasicQuery}
            onApplyPreset={(presetSpec) => {
              onApply(presetSpec);
              onClose();
            }}
            fields={fields}
          />

          {filterTab === 'multi' && (
          <>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-app p-2.5 rounded-lg border border-line">
            <div className="flex items-center gap-2">
              <span className="font-mono text-fg-muted">{tr('Match:')}</span>
              {(['AND', 'OR'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, combinator: c }))}
                  className={`px-2.5 py-1 rounded border font-mono font-bold ${
                    draft.combinator === c
                      ? 'bg-accent text-accent-fg border-accent'
                      : 'bg-surface border-line text-fg-muted'
                  }`}
                >
                  {tr(c === 'AND' ? 'All Rules (AND)' : 'Any Rule (OR)')}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 cursor-pointer text-fg">
              <input
                type="checkbox"
                checked={draft.hideZero}
                onChange={(e) => setDraft((p) => ({ ...p, hideZero: e.target.checked }))}
              />
              <span>{tr('Hide ₹0 rows')}</span>
            </label>
          </div>

          <div className="space-y-2">
            {draft.rules.map((rule, ruleIdx) => {
              const isNum = NUMERIC_FILTER_FIELDS.has(rule.field);
              const isDrCr = rule.field === 'drCr';
              return (
                <div key={rule.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-app p-2 rounded-lg border border-line">
                  <select
                    aria-label="Filter field"
                    value={rule.field}
                    onChange={(e) => handleFieldChange(rule.id, e.target.value as FilterFieldKey)}
                    className="sm:col-span-4 bg-surface border border-line rounded px-2 py-1.5 text-fg"
                  >
                    {fields.map((f) => (
                      <option key={f.key} value={f.key}>{tr(f.label)}</option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter operator"
                    value={rule.operator}
                    onChange={(e) => updateRule(rule.id, { operator: e.target.value as FilterOperator })}
                    className="sm:col-span-3 bg-surface border border-line rounded px-2 py-1.5 text-fg"
                  >
                    {isNum ? (
                      <>
                        <option value="gt">{tr('Greater than (>)')}</option>
                        <option value="gte">{tr('Greater or equal (>=)')}</option>
                        <option value="lt">{tr('Less than (<)')}</option>
                        <option value="lte">{tr('Less or equal (<=)')}</option>
                        <option value="eq">{tr('Equal to (=)')}</option>
                        <option value="neq">{tr('Not equal (!=)')}</option>
                        <option value="between">{tr('Range (From – To)')}</option>
                      </>
                    ) : isDrCr ? (
                      <>
                        <option value="exact">{tr('Is')}</option>
                        <option value="not_contains">{tr('Is Not')}</option>
                      </>
                    ) : (
                      <>
                        <option value="contains">{tr('Contains')}</option>
                        <option value="not_contains">{tr('Does Not Contain')}</option>
                        <option value="starts_with">{tr('Starts With')}</option>
                        <option value="ends_with">{tr('Ends With')}</option>
                        <option value="exact">{tr('Exact Match')}</option>
                      </>
                    )}
                  </select>

                  <div className="sm:col-span-4 flex items-center gap-1">
                    {isDrCr ? (
                      <select
                        aria-label="Debit or Credit value"
                        value={rule.value}
                        onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                        className="w-full bg-surface border border-line rounded px-2 py-1.5 text-fg"
                      >
                        <option value="Dr">Debit (Dr)</option>
                        <option value="Cr">Credit (Cr)</option>
                      </select>
                    ) : (
                      <>
                        <input
                          type="text"
                          inputMode={isNum ? 'decimal' : 'text'}
                          autoFocus={ruleIdx === 0}
                          aria-label="Filter value"
                          value={rule.value}
                          onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                          onKeyDown={handleValueKeyDown}
                          placeholder={isNum ? 'Min / Value (e.g. 0, -5)' : 'Value...'}
                          className="w-full bg-surface border border-line rounded px-2 py-1.5 text-fg"
                        />
                        {isNum && rule.operator === 'between' && (
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label="Filter max value"
                            value={rule.valueTo || ''}
                            onChange={(e) => updateRule(rule.id, { valueTo: e.target.value })}
                            onKeyDown={handleValueKeyDown}
                            placeholder="Max"
                            className="w-full bg-surface border border-line rounded px-2 py-1.5 text-fg"
                          />
                        )}
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        rules: p.rules.length > 1 ? p.rules.filter((x) => x.id !== rule.id) : [createEmptyRule(fields[0]?.key || 'particulars')]
                      }))
                    }
                    className="sm:col-span-1 p-1.5 text-fg-muted hover:text-danger justify-self-end"
                    title="Remove rule"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setDraft((p) => ({ ...p, rules: [...p.rules, createEmptyRule(fields[0]?.key || 'particulars')] }))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-line bg-app hover:border-accent text-accent font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('Add Condition')}</span>
          </button>
          </>
          )}
        </div>

        <div className="bg-app px-4 py-2.5 border-t border-line flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              onApply(EMPTY_MULTI_FILTER);
              onClose();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface text-fg-muted hover:text-fg"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{tr('Clear All')}</span>
          </button>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-line bg-surface text-fg-muted hover:text-fg">
              {tr('Cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold"
            >
              {tr('Apply Filter')}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
