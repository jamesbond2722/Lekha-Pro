import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Command, FileSpreadsheet, Package, Plus, Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { openLedger } from '../../utils/openLedger';
import { ModalShell } from './ModalShell';
import { keyHint } from '../../shortcuts/shortcutHints';

export interface CommandPaletteItem {
  id: string;
  group: 'Action' | 'Report' | 'Ledger' | 'Stock Item';
  label: string;
  subLabel?: string;
  keywords: string;
  onRun: () => void;
}

export function buildCommandPaletteItems(ctx: {
  ledgers: Array<{ id: string; name: string; groupName?: string }>;
  stockItems: Array<{ id: string; name: string; hsnCode?: string }>;
  openTab?: (view: any, title?: string, meta?: any) => void;
  openVoucherModal?: (type: any) => void;
}): CommandPaletteItem[] {
  const items: CommandPaletteItem[] = [
    { id: 'act_sales', group: 'Action', label: 'New Sales Invoice', subLabel: keyHint('f8_sales'), keywords: 'new sales invoice billing', onRun: () => ctx.openVoucherModal?.('Sales') },
    { id: 'act_purchase', group: 'Action', label: 'New Purchase Bill', subLabel: keyHint('f9_purchase'), keywords: 'new purchase bill', onRun: () => ctx.openVoucherModal?.('Purchase') },
    { id: 'act_receipt', group: 'Action', label: 'New Receipt', subLabel: keyHint('f6_receipt'), keywords: 'new receipt cash bank', onRun: () => ctx.openVoucherModal?.('Receipt') },
    { id: 'act_payment', group: 'Action', label: 'New Payment', subLabel: keyHint('f5_payment'), keywords: 'new payment expense', onRun: () => ctx.openVoucherModal?.('Payment') },
    { id: 'act_journal', group: 'Action', label: 'New Journal Entry', subLabel: keyHint('f7_journal'), keywords: 'new journal adjustment', onRun: () => ctx.openVoucherModal?.('Journal') },
    { id: 'act_scan', group: 'Action', label: 'Scan Purchase Bill (AI)', keywords: 'scan bill ocr pdf photo', onRun: () => ctx.openTab?.('scanBill', 'Scan Purchase Bill') },
    { id: 'act_chat', group: 'Action', label: 'Entry Chat & Voice (AI)', keywords: 'voice chat assistant ai', onRun: () => ctx.openTab?.('voiceAssistant', 'Voice & Quick Entry') },
    { id: 'act_bulk', group: 'Action', label: 'Bulk Excel Voucher Import', keywords: 'bulk excel import upload csv', onRun: () => ctx.openTab?.('xmlMigration', 'Import / Migration') },
    { id: 'act_proposed', group: 'Action', label: 'Proposed Entries Inbox', keywords: 'proposed entries draft approve undo', onRun: () => ctx.openTab?.('proposedEntries', 'Proposed Entries') },
    { id: 'act_backup', group: 'Action', label: 'Backup & Restore', keywords: 'backup restore lekhabak', onRun: () => ctx.openTab?.('backupRestore', 'Backup & Restore') },
    { id: 'rep_daybook', group: 'Report', label: 'Day Book', keywords: 'day book register vouchers columnar', onRun: () => ctx.openTab?.('daybook', 'Day Book') },
    { id: 'rep_pnl', group: 'Report', label: 'Profit & Loss', keywords: 'profit loss pnl income expense', onRun: () => ctx.openTab?.('pnl', 'Profit & Loss') },
    { id: 'rep_bs', group: 'Report', label: 'Balance Sheet', keywords: 'balance sheet assets liabilities', onRun: () => ctx.openTab?.('balanceSheet', 'Balance Sheet') },
    { id: 'rep_tb', group: 'Report', label: 'Trial Balance', keywords: 'trial balance tb', onRun: () => ctx.openTab?.('trialBalance', 'Trial Balance') },
    { id: 'rep_gst', group: 'Report', label: 'GST Returns (GSTR-1 / 3B / 2B)', keywords: 'gst gstr1 gstr3b gstr2b itc', onRun: () => ctx.openTab?.('gstHub', 'GST Returns') },
    { id: 'rep_stock', group: 'Report', label: 'Stock Summary & Movement Matrix', keywords: 'stock summary inventory movement', onRun: () => ctx.openTab?.('stockSummary', 'Stock Summary') },
    { id: 'rep_yearend', group: 'Report', label: 'Year-End CA Pack', keywords: 'year end ca audit pack workbook', onRun: () => ctx.openTab?.('yearEndPack', 'Year-End CA Pack') },
    { id: 'rep_workbench', group: 'Report', label: 'Reconciliation Workbench', keywords: 'reconciliation workbench negative stock duplicates', onRun: () => ctx.openTab?.('reconciliationWorkbench', 'Reconciliation Workbench') }
  ];

  for (const l of ctx.ledgers) {
    items.push({
      id: `led_${l.id}`,
      group: 'Ledger',
      label: l.name,
      subLabel: l.groupName || 'Ledger (Monthly View)',
      keywords: `${l.name} ${l.groupName || ''} ledger`.toLowerCase(),
      onRun: () => {
        if (ctx.openTab) openLedger(l.id, { openTab: ctx.openTab, ledgerName: l.name, trail: ['Command Palette'] });
      }
    });
  }

  for (const s of ctx.stockItems) {
    items.push({
      id: `stk_${s.id}`,
      group: 'Stock Item',
      label: s.name,
      subLabel: s.hsnCode ? `HSN ${s.hsnCode}` : 'Stock Item',
      keywords: `${s.name} ${s.hsnCode || ''} stock item`.toLowerCase(),
      onRun: () => ctx.openTab?.('stockSummary', `Stock: ${s.name}`, { itemId: s.id, itemName: s.name })
    });
  }

  return items;
}

export const CommandPaletteModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { ledgers = [], stockItems = [], openTab, openVoucherModal } = useApp();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const allItems = useMemo(
    () => buildCommandPaletteItems({ ledgers: ledgers as any, stockItems: stockItems as any, openTab, openVoucherModal }),
    [ledgers, stockItems, openTab, openVoucherModal]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    const words = q.split(/\s+/).filter(Boolean);
    return allItems.filter((it) => words.every((w) => it.keywords.includes(w) || it.label.toLowerCase().includes(w))).slice(0, 20);
  }, [allItems, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const runItem = (item: CommandPaletteItem) => {
    onClose();
    item.onRun();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(filtered.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && filtered[activeIdx]) { e.preventDefault(); runItem(filtered[activeIdx]); }
  };

  const iconFor = (g: CommandPaletteItem['group']) =>
    g === 'Action' ? <Plus className="w-3.5 h-3.5 text-accent" /> :
    g === 'Report' ? <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> :
    g === 'Ledger' ? <BookOpen className="w-3.5 h-3.5 text-debit" /> :
    <Package className="w-3.5 h-3.5 text-credit" />;

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Global Command Palette (Ctrl+K)"
      maxWidthClass="max-w-xl"
    >
      <div onKeyDown={handleKeyDown} className="overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-line flex items-center gap-2.5 bg-surface">
          <Search className="w-4 h-4 text-accent shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIdx(0); }}
            placeholder="Jump to any Ledger, Stock Item, Report, or Action (Ctrl+K)..."
            className="flex-1 bg-transparent text-sm text-fg focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Close Command Palette" className="p-1 rounded text-fg-muted hover:text-fg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-line">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-fg-muted">No matching ledgers, items, reports, or actions.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => runItem(item)}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 text-sm transition ${
                  idx === activeIdx ? 'bg-row-selected font-semibold text-fg' : 'bg-surface text-fg hover:bg-row-hover'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {iconFor(item.group)}
                  <div className="min-w-0">
                    <div className="truncate">{item.label}</div>
                    {item.subLabel && <div className="text-xs text-fg-muted truncate">{item.subLabel}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs text-fg-muted">
                  <span className="px-1.5 py-0.5 rounded bg-app border border-line">{item.group}</span>
                  {idx === activeIdx && <ArrowRight className="w-3.5 h-3.5 text-accent" />}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="px-3.5 py-1.5 bg-app border-t border-line flex items-center justify-between text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1"><Command className="w-3 h-3" /> ↑↓ Navigate · Enter Open · Esc Close</span>
          <span>{filtered.length} result(s)</span>
        </div>
      </div>
    </ModalShell>
  );
};
