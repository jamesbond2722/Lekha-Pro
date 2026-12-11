import React, { useRef, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { SmartDateInput } from '../common/SmartDateInput';
import { useShortcut } from '../../shortcuts/useShortcut';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  EMPTY_DAYBOOK_ADVANCED,
  type AmountOp,
  type DayBookAdvancedCriteria,
  type DrCrFilter,
  type TextMatchMode
} from '../../shared/reportFilterUtils';
import { NumericTextInput } from '../common/inputs';

interface DayBookFilterBarProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedType: string;
  setSelectedType: (type: string) => void;
  fromDate: string;
  setFromDate: (date: string) => void;
  toDate: string;
  setToDate: (date: string) => void;
  auditPill: 'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED';
  setAuditPill: (pill: 'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED') => void;
  includeNonAccounting?: boolean;
  setIncludeNonAccounting?: (val: boolean) => void;
  advanced: DayBookAdvancedCriteria;
  setAdvanced: (next: DayBookAdvancedCriteria) => void;
  rightSlot?: React.ReactNode;
}

export const DayBookFilterBar: React.FC<DayBookFilterBarProps> = ({
  searchTerm,
  setSearchTerm,
  selectedType,
  setSelectedType,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  auditPill,
  setAuditPill,
  includeNonAccounting = false,
  setIncludeNonAccounting,
  advanced,
  setAdvanced,
  rightSlot
}) => {
  const { tr } = useTranslation();
  const [showMore, setShowMore] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useShortcut({
    scope: 'report',
    handlers: {
      focus_report_search: () => searchRef.current?.focus(),
    }
  });

  const activeAdvCount = [
    advanced.partyQuery.trim() !== '',
    advanced.narrationQuery.trim() !== '',
    advanced.voucherNoQuery.trim() !== '',
    advanced.drCr !== 'ALL',
    advanced.amountOp !== 'any',
    auditPill !== 'ALL'
  ].filter(Boolean).length;

  return (
    <div className="print:hidden shrink-0 bg-surface px-3 py-1.5 rounded-xl border border-line shadow-sm space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-fg-muted" />
          <input
            ref={searchRef}
            type="text"
            aria-label="Search Day Book"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={tr('Search voucher, party... (Ctrl+F)')}
            className="w-full bg-surface-subtle border border-line focus:border-accent rounded-lg pl-8 pr-2.5 py-1 text-fg placeholder-fg-muted focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter voucher type"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="bg-surface-subtle border border-line focus:border-accent rounded-lg px-2.5 py-1 text-fg focus:outline-none font-medium"
        >
          <option value="ALL">{tr('All Voucher Types')}</option>
          <option value="Sales">{tr('Sales (F8)')}</option>
          <option value="Purchase">{tr('Purchase (F9)')}</option>
          <option value="Payment">{tr('Payment (F5)')}</option>
          <option value="Receipt">{tr('Receipt (F6)')}</option>
          <option value="Contra">{tr('Contra (F4)')}</option>
          <option value="Journal">{tr('Journal (F7)')}</option>
          <option value="Debit Note">{tr('Debit Note')}</option>
          <option value="Credit Note">{tr('Credit Note')}</option>
          <option value="Sales Order">{tr('Sales Order')}</option>
          <option value="Purchase Order">{tr('Purchase Order')}</option>
          <option value="Quotation">{tr('Quotation')}</option>
          <option value="Proforma Invoice">{tr('Proforma Invoice')}</option>
          <option value="Memorandum">{tr('Memorandum')}</option>
          <option value="Reversing Journal">{tr('Reversing Journal')}</option>
        </select>

        {selectedType === 'ALL' && setIncludeNonAccounting && (
          <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-line bg-surface-subtle text-fg-secondary hover:text-fg cursor-pointer select-none">
            <input
              type="checkbox"
              aria-label="Include Orders, Memos & Optional Vouchers"
              checked={includeNonAccounting}
              onChange={(e) => setIncludeNonAccounting(e.target.checked)}
            />
            <span>{tr('Include Orders / Memos')}</span>
          </label>
        )}

        <div className="flex items-center space-x-1 bg-surface-subtle border border-line rounded-lg px-2 py-1 font-mono">
          <span className="text-fg-muted shrink-0">{tr('From:')}</span>
          <SmartDateInput
            edge="start"
            value={fromDate}
            referenceDate={toDate}
            onChange={setFromDate}
            ariaLabel="Day Book From Date"
            className="bg-transparent text-fg focus:outline-none w-24"
          />
        </div>

        <div className="flex items-center space-x-1 bg-surface-subtle border border-line rounded-lg px-2 py-1 font-mono">
          <span className="text-fg-muted shrink-0">{tr('To:')}</span>
          <SmartDateInput
            edge="end"
            value={toDate}
            referenceDate={toDate}
            onChange={setToDate}
            ariaLabel="Day Book To Date"
            className="bg-transparent text-fg focus:outline-none w-24"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium ${
            showMore || activeAdvCount > 0
              ? 'border-accent bg-accent-soft text-accent font-semibold'
              : 'border-line bg-surface-subtle text-fg-secondary hover:text-fg'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Range &amp; Criteria Filter{activeAdvCount > 0 ? ` (${activeAdvCount})` : ''}</span>
        </button>

        {activeAdvCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setAdvanced(EMPTY_DAYBOOK_ADVANCED);
              setAuditPill('ALL');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-line text-fg-muted hover:text-fg"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        )}

        {rightSlot && <div className="ml-auto flex items-center gap-3">{rightSlot}</div>}
      </div>

      {showMore && (
        <div className="pt-2 border-t border-line space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
            <select
              aria-label="DayBook match mode"
              value={advanced.textMode}
              onChange={(e) => setAdvanced({ ...advanced, textMode: e.target.value as TextMatchMode })}
              className="bg-app border border-line rounded px-2 py-1 text-fg"
            >
              <option value="contains">Contains Text</option>
              <option value="startsWith">Starts With</option>
              <option value="exact">Exact Match</option>
            </select>
            <input
              type="text"
              aria-label="Filter by Party or Ledger"
              value={advanced.partyQuery}
              onChange={(e) => setAdvanced({ ...advanced, partyQuery: e.target.value })}
              placeholder="Ledger / Party..."
              className="bg-app border border-line rounded px-2.5 py-1 text-fg"
            />
            <input
              type="text"
              aria-label="Filter by Voucher Number"
              value={advanced.voucherNoQuery}
              onChange={(e) => setAdvanced({ ...advanced, voucherNoQuery: e.target.value })}
              placeholder="Voucher #..."
              className="bg-app border border-line rounded px-2.5 py-1 text-fg"
            />
            <input
              type="text"
              aria-label="Filter by Narration"
              value={advanced.narrationQuery}
              onChange={(e) => setAdvanced({ ...advanced, narrationQuery: e.target.value })}
              placeholder="Narration contains..."
              className="bg-app border border-line rounded px-2.5 py-1 text-fg"
            />
            <select
              aria-label="Filter Dr Cr side"
              value={advanced.drCr}
              onChange={(e) => setAdvanced({ ...advanced, drCr: e.target.value as DrCrFilter })}
              className="bg-app border border-line rounded px-2 py-1 text-fg"
            >
              <option value="ALL">Dr &amp; Cr Entries</option>
              <option value="Dr">Has Debit (Dr)</option>
              <option value="Cr">Has Credit (Cr)</option>
            </select>
            <div className="flex items-center gap-1">
              <select
                aria-label="DayBook amount rule"
                value={advanced.amountOp}
                onChange={(e) => setAdvanced({ ...advanced, amountOp: e.target.value as AmountOp })}
                className="bg-app border border-line rounded px-1.5 py-1 text-fg w-24"
              >
                <option value="any">Any ₹</option>
                <option value="gt">&gt; ₹</option>
                <option value="lt">&lt; ₹</option>
                <option value="eq">= ₹</option>
                <option value="between">Between</option>
              </select>
              {advanced.amountOp !== 'any' && (
                <NumericTextInput
                  maxDecimals={2}
                  aria-label="DayBook min rupees"
                  value={advanced.minRupees}
                  onChange={(e) => setAdvanced({ ...advanced, minRupees: e.target.value })}
                  placeholder="₹ Min"
                  className="bg-app border border-line rounded px-2 py-1 text-fg font-mono w-20"
                />
              )}
              {advanced.amountOp === 'between' && (
                <NumericTextInput
                  maxDecimals={2}
                  aria-label="DayBook max rupees"
                  value={advanced.maxRupees}
                  onChange={(e) => setAdvanced({ ...advanced, maxRupees: e.target.value })}
                  placeholder="₹ Max"
                  className="bg-app border border-line rounded px-2 py-1 text-fg font-mono w-20"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <span className="text-fg-muted">{tr('Audit Filter:')}</span>
            {(['ALL', 'CREATED', 'ALTERED', 'CANCELLED'] as const).map((pill) => (
              <button
                key={pill}
                type="button"
                onClick={() => setAuditPill(pill)}
                className={`px-2 py-0.5 rounded font-bold uppercase transition ${
                  auditPill === pill
                    ? 'bg-accent text-accent-fg'
                    : 'bg-app text-fg-muted hover:text-fg border border-line'
                }`}
              >
                {tr(pill)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
