import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Book, Box, FolderPlus, Layers, Ruler, Search, ShieldCheck, FileText, Tag, Warehouse, ChevronRight } from 'lucide-react';
import type { MasterModalType } from '../../context/useUIState';
import { useTranslation } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/types';
import { useApp } from '../../context/AppContext';
import { filterAndRankByQuery } from '../../utils/universalSearch';

export type SelectableMasterType = Exclude<MasterModalType, 'chooser'>;

type MasterSection = 'Accounting Masters' | 'Inventory Masters' | 'Statutory Details';

interface MasterChoiceItem {
  id: string;
  selectType?: SelectableMasterType;
  settingsTab?: 'gst' | 'company';
  labelKey?: TranslationKey;
  descKey?: TranslationKey;
  labelFallback?: string;
  descFallback?: string;
  section: MasterSection;
  hotkeyHint: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MASTER_CHOICES: MasterChoiceItem[] = [
  { id: 'group', selectType: 'group', labelKey: 'masAccountGroup', descKey: 'masAccountGroupDesc', section: 'Accounting Masters', hotkeyHint: 'G', icon: FolderPlus },
  { id: 'ledger', selectType: 'ledger', labelKey: 'masLedger', descKey: 'masLedgerDesc', section: 'Accounting Masters', hotkeyHint: 'L', icon: Book },
  { id: 'stat_gst', settingsTab: 'gst', labelFallback: 'Company GST Details', descFallback: 'GSTIN, State Registration & Tax Setup', section: 'Statutory Details', hotkeyHint: 'T', icon: ShieldCheck },
  { id: 'stat_pan', settingsTab: 'company', labelFallback: 'PAN / CIN & TDS Details', descFallback: 'Company PAN, TAN & Statutory Profile', section: 'Statutory Details', hotkeyHint: 'P', icon: FileText },
  { id: 'stockGroup', selectType: 'stockGroup', labelKey: 'masStockGroup', descKey: 'masStockGroupDesc', section: 'Inventory Masters', hotkeyHint: 'S', icon: Layers },
  { id: 'stockItem', selectType: 'stockItem', labelKey: 'masStockItem', descKey: 'masStockItemDesc', section: 'Inventory Masters', hotkeyHint: 'I', icon: Box },
  { id: 'category', selectType: 'category', labelKey: 'masStockCategory', descKey: 'masStockCategoryDesc', section: 'Inventory Masters', hotkeyHint: 'C', icon: Tag },
  { id: 'unit', selectType: 'unit', labelKey: 'masUnitMeasure', descKey: 'masUnitMeasureDesc', section: 'Inventory Masters', hotkeyHint: 'U', icon: Ruler },
  { id: 'godown', selectType: 'godown', labelKey: 'masGodownLocation', descKey: 'masGodownLocationDesc', section: 'Inventory Masters', hotkeyHint: 'W', icon: Warehouse }
];

interface MasterTypeChooserProps {
  onSelect: (type: SelectableMasterType) => void;
}

export const MasterTypeChooser: React.FC<MasterTypeChooserProps> = ({ onSelect }) => {
  const { t, tr } = useTranslation();
  const { openTab, closeMasterModal } = useApp();
  const [filter, setFilter] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    filterInputRef.current?.focus();
  }, []);

  const translatedChoices = useMemo(
    () =>
      MASTER_CHOICES.map((c) => ({
        ...c,
        label: c.labelKey ? t(c.labelKey) : tr(c.labelFallback || ''),
        description: c.descKey ? t(c.descKey) : tr(c.descFallback || '')
      })),
    [t, tr]
  );

  const filtered = useMemo(
    () =>
      filterAndRankByQuery(
        translatedChoices,
        filter,
        (item) => item.label,
        (item) => [item.section, item.description, item.hotkeyHint]
      ),
    [filter, translatedChoices]
  );

  const activateChoice = (item: MasterChoiceItem) => {
    if (item.selectType) {
      onSelect(item.selectType);
    } else if (item.settingsTab) {
      closeMasterModal();
      openTab('configure', 'Settings & Preferences', { settingsTab: item.settingsTab });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMasterModal();
      return;
    }
    if (e.key === 'Backspace' && filter.length === 0) {
      e.preventDefault();
      e.stopPropagation();
      closeMasterModal();
      return;
    }
    if (filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setActiveIndex((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      setActiveIndex(filtered.length - 1);
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      const target = filtered[Math.min(activeIndex, filtered.length - 1)];
      if (target) activateChoice(target);
    }
  };

  const renderSection = (sectionName: MasterSection) => {
    const rows = filtered.filter((item) => item.section === sectionName);
    if (rows.length === 0) return null;
    const sectionHeading =
      sectionName === 'Accounting Masters'
        ? t('masAccountingMasters')
        : sectionName === 'Inventory Masters'
        ? t('masInventoryMasters')
        : tr(sectionName);
    return (
      <div className="space-y-1.5">
        <div className="text-xs font-bold uppercase tracking-wider text-accent px-1">
          {sectionHeading}
        </div>
        <div className="space-y-1">
          {rows.map((item) => {
            const Icon = item.icon;
            const globalIdx = filtered.findIndex((f) => f.id === item.id);
            const isActive = globalIdx === Math.min(activeIndex, filtered.length - 1);
            return (
              <button
                key={item.id}
                type="button"
                onMouseMove={(e) => {
                  const prev = lastPointerRef.current;
                  if (prev && Math.abs(e.clientX - prev.x) <= 1 && Math.abs(e.clientY - prev.y) <= 1) return;
                  lastPointerRef.current = { x: e.clientX, y: e.clientY };
                  if (activeIndex !== globalIdx) setActiveIndex(globalIdx);
                }}
                onClick={() => activateChoice(item)}
                className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center justify-between gap-3 ${
                  isActive
                    ? 'bg-accent text-accent-fg border-accent shadow-sm'
                    : 'bg-app border-line hover:border-accent/60 text-fg'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`p-1.5 rounded-lg shrink-0 ${isActive ? 'bg-accent-fg/15 text-accent-fg' : 'bg-surface border border-line text-accent'}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div className={`text-[11px] truncate ${isActive ? 'opacity-90' : 'text-fg-muted'}`}>{item.description}</div>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 shrink-0">
                  <kbd className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${isActive ? 'border-accent-fg/40' : 'border-line text-fg-muted'}`}>{item.hotkeyHint}</kbd>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div onKeyDown={handleKeyDown} className="space-y-3">
      <div className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-bold flex items-center justify-between">
        <span>{tr('List of Masters')}</span>
        <span className="text-[11px] opacity-90">{tr('Accounting • Inventory • Statutory Details')}</span>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-fg-muted absolute left-3 top-2.5" />
        <input
          ref={filterInputRef}
          type="text"
          autoFocus
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setActiveIndex(0);
          }}
          placeholder="Search master type (Group, Ledger, Stock Item, GST, PAN...)"
          aria-label="Filter master types"
          className="w-full bg-app border border-line focus:border-accent rounded-xl pl-9 pr-3 py-2 text-sm text-fg focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="p-6 text-center text-xs text-fg-muted border border-dashed border-line rounded-xl">
          No master type matches &quot;{filter}&quot;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            {renderSection('Accounting Masters')}
            {renderSection('Statutory Details')}
          </div>
          <div>{renderSection('Inventory Masters')}</div>
        </div>
      )}

      <div className="text-xs text-fg-muted flex items-center justify-between pt-2 border-t border-line">
        <span>↑/↓ navigate • Enter open • Backspace / Esc close</span>
        <span>{filtered.length} masters</span>
      </div>
    </div>
  );
};
