import React, { useMemo, useRef, useState } from 'react';
import { BarChart3, List, Plus } from 'lucide-react';
import { PeriodBucketsPanel } from '../reports/PeriodBucketsPanel';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import { formatPaise } from '../../utils/formatters';
import type { VoucherType } from '../../types';

const ROW_LIMIT = 1000;

interface Props {
  types: VoucherType[];
}

/** A plain list of the vouchers of one or more types, newest first. Enter opens, buttons create. */
export const VoucherTypeRegisterSection: React.FC<Props> = ({ types }) => {
  const { tr } = useTranslation();
  const { activeCompany, vouchers = [], openVoucherModal, openTab } = useApp();
  const [mode, setMode] = useState<'list' | 'period'>('list');
  const primaryRegisterType = types.length === 1 && (types[0] === 'Sales' || types[0] === 'Purchase') ? types[0] : null;
  const [term, setTerm] = useState('');
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  const rows = useMemo(() => {
    const t = term.trim().toLowerCase();
    return vouchers
      .filter((v) => types.includes(v.voucherType))
      .filter((v) => !t || `${v.voucherNumber} ${v.partyName ?? ''} ${v.narration ?? ''}`.toLowerCase().includes(t))
      .sort((a, b) => (a.date === b.date ? b.voucherNumber.localeCompare(a.voucherNumber) : b.date.localeCompare(a.date)));
  }, [vouchers, types, term]);

  const shown = rows.slice(0, ROW_LIMIT);

  const moveFocus = (from: HTMLElement, delta: number) => {
    const all = Array.from(bodyRef.current?.querySelectorAll<HTMLElement>('tr[data-row]') ?? []);
    const next = all[all.indexOf(from) + delta];
    if (next) next.focus();
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-3 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={tr('Search number, party or narration')}
          aria-label={tr('Search')}
          className="flex-1 min-w-[12rem] px-2 py-1 text-xs rounded border border-line bg-app text-fg"
        />
        {primaryRegisterType && (
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'list' ? 'period' : 'list'))}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface border border-line hover:border-accent text-xs font-semibold text-fg"
          >
            {mode === 'list' ? <BarChart3 className="w-3.5 h-3.5 text-accent" /> : <List className="w-3.5 h-3.5 text-accent" />}
            <span>{mode === 'list' ? 'Period Summary (Ctrl+H)' : 'Voucher List'}</span>
          </button>
        )}
        {types.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => openVoucherModal(t)}
            className="flex items-center gap-1 px-3 py-1 rounded bg-accent text-accent-fg text-xs font-bold font-mono"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden /> {tr(t)}
          </button>
        ))}
      </div>

      {mode === 'period' && primaryRegisterType ? (
        <div className="flex-1 min-h-0 overflow-auto">
          <PeriodBucketsPanel
            reportKey={`${primaryRegisterType.toLowerCase()}RegisterPeriod`}
            targetKind="voucher_type"
            title={`${primaryRegisterType} Register — Period Summary`}
            companyName={activeCompany?.name}
            voucherType={primaryRegisterType}
            fromDate={activeCompany?.financialYearStart || '2026-04-01'}
            toDate={activeCompany?.financialYearEnd || '2027-03-31'}
            onDrillDown={(pt) => openTab('daybook', `${primaryRegisterType} Register (${pt.bucketLabel})`, { fromDate: pt.fromDate, toDate: pt.toDate, voucherType: primaryRegisterType })}
          />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-fg-muted">
          {term ? tr('No vouchers match your search.') : tr('No vouchers of this type yet. Use the button above to create one.')}
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto border border-line rounded">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface text-fg-muted">
              <tr>
                <th className="text-left px-2 py-1.5">{tr('Date')}</th>
                <th className="text-left px-2 py-1.5">{tr('Voucher No')}</th>
                <th className="text-left px-2 py-1.5">{tr('Type')}</th>
                <th className="text-left px-2 py-1.5">{tr('Particulars')}</th>
                <th className="text-right px-2 py-1.5">{tr('Amount')}</th>
              </tr>
            </thead>
            <tbody ref={bodyRef}>
              {shown.map((v) => (
                <tr
                  key={v.id}
                  data-row
                  tabIndex={0}
                  onClick={() => openVoucherModal(v.voucherType, v)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') openVoucherModal(v.voucherType, v);
                    else if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(e.currentTarget, 1); }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); moveFocus(e.currentTarget, -1); }
                  }}
                  className={`cursor-pointer border-t border-line hover:bg-surface focus:bg-surface focus:outline-none focus:ring-1 focus:ring-accent ${v.isCancelled ? 'line-through text-fg-muted' : ''}`}
                >
                  <td className="px-2 py-1 whitespace-nowrap">{v.date}</td>
                  <td className="px-2 py-1 whitespace-nowrap font-mono">{v.voucherNumber}</td>
                  <td className="px-2 py-1 whitespace-nowrap">{tr(v.voucherType)}{v.isCancelled ? ` (${tr('Cancelled')})` : ''}</td>
                  <td className="px-2 py-1 truncate max-w-[16rem]">{v.partyName || v.narration || ''}</td>
                  <td className="px-2 py-1 text-right font-mono">{formatPaise(v.totalAmountPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="text-2xs text-fg-muted">
        {rows.length > ROW_LIMIT
          ? tr('Showing the newest {n} of {total}. Use the Day Book to see all.', { n: ROW_LIMIT, total: rows.length })
          : tr('{n} voucher(s)', { n: rows.length })}
      </div>
    </div>
  );
};
