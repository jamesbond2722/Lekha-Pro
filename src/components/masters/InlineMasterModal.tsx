import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { MasterModalType } from '../../context/useUIState';
import { CreateLedgerForm } from './CreateLedgerForm';
import { CreateStockItemForm } from './CreateStockItemForm';
import { CreateGroupForm } from './CreateGroupForm';
import { CreateStockGroupForm } from './CreateStockGroupForm';
import { CreateCategoryForm } from './CreateCategoryForm';
import { CreateUnitForm } from './CreateUnitForm';
import { CreateGodownForm } from './CreateGodownForm';
import { MasterTypeChooser, type SelectableMasterType } from './MasterTypeChooser';
import { X, Book, Box, FolderPlus, Layers, Tag, Ruler, Warehouse, ArrowLeft } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

interface InlineMasterModalProps {
  onSuccess?: (createdId: string, createdName: string, type: MasterModalType) => void;
}

interface MasterTabDef {
  id: SelectableMasterType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ACCOUNTING_TABS: MasterTabDef[] = [
  { id: 'group', label: 'A/c Group', icon: FolderPlus },
  { id: 'ledger', label: 'Ledger', icon: Book }
];

const INVENTORY_TABS: MasterTabDef[] = [
  { id: 'stockItem', label: 'Stock Item', icon: Box },
  { id: 'stockGroup', label: 'Stock Group', icon: Layers },
  { id: 'category', label: 'Category', icon: Tag },
  { id: 'unit', label: 'Unit', icon: Ruler },
  { id: 'godown', label: 'Godown', icon: Warehouse }
];

const isAccountingType = (t: MasterModalType): boolean => t === 'ledger' || t === 'group';

export const InlineMasterModal: React.FC<InlineMasterModalProps> = ({ onSuccess }) => {
  const { isMasterModalOpen, closeMasterModal, masterModalType } = useApp();
  const [activeTab, setActiveTab] = useState<MasterModalType>(masterModalType || 'chooser');
  const [cameFromChooser, setCameFromChooser] = useState(masterModalType === 'chooser');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (isMasterModalOpen && masterModalType) {
      setActiveTab(masterModalType);
      setCameFromChooser(masterModalType === 'chooser');
    }
  }, [isMasterModalOpen, masterModalType]);

  const handleDismiss = () => {
    if (cameFromChooser && activeTab !== 'chooser') {
      setActiveTab('chooser');
    } else {
      closeMasterModal();
    }
  };

  const domainTabs = isAccountingType(activeTab) ? ACCOUNTING_TABS : INVENTORY_TABS;

  const moveTab = (delta: number, moveFocus = false) => {
    if (activeTab === 'chooser') return;
    const idx = domainTabs.findIndex((t) => t.id === activeTab);
    const nextIdx = (Math.max(0, idx) + delta + domainTabs.length) % domainTabs.length;
    const nextTab = domainTabs[nextIdx].id;
    setActiveTab(nextTab);
    if (moveFocus) {
      requestAnimationFrame(() => tabRefs.current[nextTab]?.focus());
    }
  };

  const handleModalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (activeTab === 'chooser') return;
    if (!e.altKey) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveTab(1, false);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveTab(-1, false);
    }
  };

  const handleTabListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      moveTab(1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      moveTab(-1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      setActiveTab(domainTabs[0].id);
      requestAnimationFrame(() => tabRefs.current[domainTabs[0].id]?.focus());
    } else if (e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      const last = domainTabs[domainTabs.length - 1].id;
      setActiveTab(last);
      requestAnimationFrame(() => tabRefs.current[last]?.focus());
    }
  };

  const headerTitle =
    activeTab === 'chooser'
      ? 'Create Master — List of Masters'
      : isAccountingType(activeTab)
        ? 'Accounting Master Creation'
        : 'Inventory Master Creation';

  return (
    <ModalShell
      isOpen={isMasterModalOpen}
      onDismiss={handleDismiss}
      ariaLabel={headerTitle}
      maxWidthClass={activeTab === 'group' ? 'max-w-4xl' : 'max-w-2xl'}
      panelClassName="border-2 border-accent"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div onKeyDown={handleModalKeyDown} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="bg-surface px-4 py-3 border-b border-line flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            {activeTab !== 'chooser' && (
              <button
                type="button"
                onClick={() => {
                  setCameFromChooser(true);
                  setActiveTab('chooser');
                }}
                className="p-1 rounded-md border border-line bg-app text-fg-secondary hover:text-fg hover:border-accent transition"
                title="Back to List of Masters (Esc)"
                aria-label="Back to List of Masters"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <span className="font-mono text-xs bg-accent text-accent-fg px-1.5 py-0.5 rounded font-extrabold shrink-0">
              {activeTab === 'chooser' ? 'C' : 'Alt + C'}
            </span>
            <h2 className="text-sm font-bold text-fg uppercase tracking-wider font-mono truncate">
              {headerTitle}
            </h2>
          </div>

          <button
            onClick={closeMasterModal}
            aria-label="Close Master Creation"
            className="text-fg-muted hover:text-fg p-1 rounded hover:bg-app shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeTab !== 'chooser' && (
          <div
            role="tablist"
            aria-label="Master type"
            onKeyDown={handleTabListKeyDown}
            className="bg-app px-3 py-2 border-b border-line flex items-center justify-between gap-2 overflow-x-auto"
          >
            <div className="flex items-center gap-1">
              {domainTabs.map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1.5 whitespace-nowrap shrink-0 focus:outline-none focus:ring-1 focus:ring-accent ${
                      isSelected ? 'bg-accent text-accent-fg font-bold' : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-fg-muted hidden sm:inline shrink-0">
              {isAccountingType(activeTab) ? 'Accounting only' : 'Inventory only'}
            </span>
          </div>
        )}

        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {activeTab === 'chooser' && (
            <MasterTypeChooser
              onSelect={(selected) => {
                setCameFromChooser(true);
                setActiveTab(selected);
              }}
            />
          )}
          {activeTab === 'ledger' && (
            <CreateLedgerForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
          {activeTab === 'group' && (
            <CreateGroupForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
          {activeTab === 'stockItem' && (
            <CreateStockItemForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
          {activeTab === 'stockGroup' && (
            <CreateStockGroupForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
          {activeTab === 'category' && (
            <CreateCategoryForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
          {activeTab === 'unit' && (
            <CreateUnitForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
          {activeTab === 'godown' && (
            <CreateGodownForm onSuccess={onSuccess as any} onCancel={closeMasterModal} />
          )}
        </div>
      </div>
    </ModalShell>
  );
};
