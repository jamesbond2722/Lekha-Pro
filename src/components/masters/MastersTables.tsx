import React from 'react';
import { Ledger, StockItem, AccountGroup } from '../../types';
import { formatPaise } from '../../utils/formatters';
import { KeyboardList } from '../common/KeyboardList';
import { BookOpen, Edit3, Trash2 } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface LedgersTableProps {
  ledgers: Ledger[];
  onEsc: () => void;
  onEnter?: (ledger: Ledger) => void;
  onViewRegister?: (ledger: Ledger) => void;
  onAlter?: (ledger: Ledger) => void;
  onDelete?: (ledger: Ledger) => void;
}

export const MastersLedgersTable: React.FC<LedgersTableProps> = ({
  ledgers,
  onEsc,
  onEnter,
  onViewRegister,
  onAlter,
  onDelete
}) => {
  const { tr, tm } = useTranslation();
  return (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs tabular-nums">
      <thead>
        <tr className="bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary">
          <th className="py-2.5 px-3">{tr('Ledger Name')}</th>
          <th className="py-2.5 px-3">{tr('Parent Group')}</th>
          <th className="py-2.5 px-2">{tr('GSTIN')}</th>
          <th className="py-2.5 px-2">{tr('State')}</th>
          <th className="py-2.5 px-3 text-right">{tr('Opening Balance')}</th>
          <th className="py-2.5 px-2 text-right">{tr('Actions')}</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-line"
        items={ledgers}
        getKey={(l) => l.id}
        getText={(l) => l.name}
        onEnter={onEnter || onAlter}
        onEsc={onEsc}
        emptyMessage="No ledgers found."
        renderItem={(l, idx, isSelected) => (
          <tr
            key={l.id}
            onClick={() => (onEnter || onAlter)?.(l)}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-accent-soft font-semibold text-fg' : 'hover:bg-surface-subtle'
            }`}
          >
            <td className="py-2.5 px-3 text-fg flex items-center gap-1.5 font-medium">
              {isSelected && <span className="text-accent font-bold">▶</span>}
              <span>{tm(l.name, l.localName)}</span>
            </td>
            <td className="py-2.5 px-3">
              <span className="inline-block px-2 py-0.5 rounded-md bg-surface-subtle border border-line text-fg-secondary text-[11px] font-medium">
                {tm(l.groupName || l.groupId)}
              </span>
            </td>
            <td className="py-2.5 px-2 text-fg-muted text-xs">{l.gstin || '-'}</td>
            <td className="py-2.5 px-2 text-fg-muted text-xs">{l.state ? `${l.state} (${l.stateCode})` : '-'}</td>
            <td className="py-2.5 px-3 text-right font-semibold text-fg">
              {l.openingBalancePaise > 0 ? `${formatPaise(l.openingBalancePaise)} ${l.openingBalanceType}` : '-'}
            </td>
            <td className="py-2.5 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onViewRegister && (
                  <button
                    type="button"
                    title="Ledger Vouchers & Monthly Summary"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewRegister(l);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 hover:text-accent text-fg-secondary hover:bg-surface rounded-md border border-transparent hover:border-line transition"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline text-[11px] font-medium">Statement</span>
                  </button>
                )}
                {onAlter && (
                  <button
                    type="button"
                    title="Alter Ledger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(l);
                    }}
                    className="p-1.5 hover:text-accent text-fg-muted hover:bg-surface rounded-md transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && !l.isReserved && (
                  <button
                    type="button"
                    title="Delete Ledger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(l);
                    }}
                    className="p-1.5 hover:text-danger text-fg-muted hover:bg-surface rounded-md transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </td>
          </tr>
        )}
      />
    </table>
  </div>
  );
};

interface StockTableProps {
  items: StockItem[];
  onEsc: () => void;
  onEnter?: (item: StockItem) => void;
}

export const MastersStockTable: React.FC<StockTableProps> = ({ items, onEsc, onEnter }) => {
  const { tr, tm } = useTranslation();
  return (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs tabular-nums">
      <thead>
        <tr className="bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary">
          <th className="py-2.5 px-3">{tr('Item Name')}</th>
          <th className="py-2.5 px-2">{tr('Alias / SKU')}</th>
          <th className="py-2.5 px-2">{tr('HSN Code')}</th>
          <th className="py-2.5 px-2 text-center">{tr('Unit')}</th>
          <th className="py-2.5 px-2 text-center">{tr('GST %')}</th>
          <th className="py-2.5 px-3 text-right">{tr('Standard Pur. Rate')}</th>
          <th className="py-2.5 px-3 text-right">{tr('Standard Sell Rate')}</th>
          <th className="py-2.5 px-3 text-right text-accent">{tr('Current Qty')}</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-line"
        items={items}
        getKey={(s) => s.id}
        getText={(s) => s.name}
        onEnter={onEnter}
        onEsc={onEsc}
        emptyMessage="No stock items found."
        renderItem={(item, idx, isSelected) => (
          <tr
            key={item.id}
            onClick={() => onEnter?.(item)}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-accent-soft font-semibold text-fg' : 'hover:bg-surface-subtle'
            }`}
          >
            <td className="py-2.5 px-3 text-fg flex items-center gap-1.5 font-medium">
              {isSelected && <span className="text-accent font-bold">▶</span>}
              <span>{tm(item.name, item.localName)}</span>
            </td>
            <td className="py-2.5 px-2 text-fg-muted">{item.alias || '-'}</td>
            <td className="py-2.5 px-2 text-accent font-medium">{item.hsnCode}</td>
            <td className="py-2.5 px-2 text-center text-fg-muted">{tm(item.unitSymbol)}</td>
            <td className="py-2.5 px-2 text-center text-success font-semibold">{item.gstRatePercent}%</td>
            <td className="py-2.5 px-3 text-right text-fg-secondary">{formatPaise(item.standardPurchasePricePaise)}</td>
            <td className="py-2.5 px-3 text-right font-semibold text-fg">{formatPaise(item.standardSellingPricePaise)}</td>
            <td className="py-2.5 px-3 text-right font-semibold text-accent bg-surface-subtle/60">
              {item.currentQty} {tm(item.unitSymbol)}
            </td>
          </tr>
        )}
      />
    </table>
  </div>
  );
};

interface GroupsTableProps {
  groups: AccountGroup[];
  onEsc: () => void;
  onAlter?: (group: AccountGroup) => void;
  onDelete?: (group: AccountGroup) => void;
}

export const MastersGroupsTable: React.FC<GroupsTableProps> = ({
  groups,
  onEsc,
  onAlter,
  onDelete
}) => {
  const { tr, tm } = useTranslation();
  const groupNameById = React.useMemo(
    () => new Map(groups.map((grp) => [grp.id, tm(grp.name, grp.localName)])),
    [groups, tm]
  );
  return (
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse text-xs">
      <thead>
        <tr className="bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary">
          <th className="py-2.5 px-3">{tr('Group Name')}</th>
          <th className="py-2.5 px-3">{tr('Under (Parent)')}</th>
          <th className="py-2.5 px-3">{tr('Accounting Nature')}</th>
          <th className="py-2.5 px-3">{tr('Affects Gross Profit')}</th>
          <th className="py-2.5 px-2 text-right">{tr('Actions')}</th>
        </tr>
      </thead>
      <KeyboardList
        as="tbody"
        className="divide-y divide-line"
        items={groups}
        getKey={(g) => g.id}
        getText={(g) => g.name}
        onEnter={onAlter}
        onEsc={onEsc}
        renderItem={(g, idx, isSelected) => (
          <tr
            key={g.id}
            onClick={() => onAlter?.(g)}
            className={`cursor-pointer transition ${
              isSelected ? 'bg-accent-soft font-semibold text-fg' : 'hover:bg-surface-subtle'
            }`}
          >
            <td className="py-2.5 px-3 text-fg flex items-center gap-1.5 font-medium">
              {isSelected && <span className="text-accent font-bold">▶</span>}
              <span>{tm(g.name, g.localName)}</span>
              {g.isSystem && (
                <span className="ml-2 text-[10px] font-medium bg-surface-subtle border border-line text-fg-muted px-1.5 py-0.5 rounded">
                  {tr('Built-in')}
                </span>
              )}
            </td>
            <td className="py-2.5 px-3 text-fg-secondary">
              {g.parentGroupId ? (
                <span>{groupNameById.get(g.parentGroupId) || '—'}</span>
              ) : (
                <span className="text-[11px] font-medium text-accent">{tr('Primary (Top-Level)')}</span>
              )}
            </td>
            <td className="py-2.5 px-3">
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                g.nature === 'Asset' || g.nature === 'Liability' ? 'bg-accent-soft text-accent' :
                g.nature === 'Income' ? 'bg-[var(--success-soft)] text-success' :
                'bg-[var(--danger-soft)] text-danger'
              }`}>
                {tr(g.nature)}
              </span>
            </td>
            <td className="py-2.5 px-3 text-fg-secondary">
              {g.affectsGrossProfit ? tr('Yes (Trading Account)') : tr('No (Balance Sheet / Net Profit)')}
            </td>
            <td className="py-2 px-2 text-right">
              <div className="flex items-center justify-end space-x-1">
                {onAlter && (
                  <button
                    type="button"
                    title={tr('Alter Group')}
                    aria-label={`${tr('Alter Group')} ${g.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAlter(g);
                    }}
                    className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && !g.isSystem && (
                  <button
                    type="button"
                    title={tr('Delete Group')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(g);
                    }}
                    className="p-1 hover:text-danger text-fg-muted hover:bg-surface rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </td>
          </tr>
        )}
      />
    </table>
  </div>
  );
};


