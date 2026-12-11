import React, { useCallback, useMemo, useRef, useState } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { useShortcut } from '../../shortcuts/useShortcut';
import { Ledger } from '../../types';
import {
  PickerField,
  PickerGroupLike,
  PickerLedgerLike,
  getPickerLedgers,
  groupNameFor
} from '../../shared/ledgerPickerRules';
import { ledgerSearchText, orderByRecent, rememberRecent } from '../../shared/ledgerSearch';
import { useTranslation } from '../../i18n/LanguageContext';

/**
 * LedgerPicker v2 (Phase P3 / Rule R1):
 * The single searchable ledger picker across vouchers, GST mapping, fixed assets,
 * banking, TDS, scan review, and workbench screens.
 * Supports optional groupFilter, case-insensitive sorting, recent-first ordering,
 * Alt+F "More Ledgers", and "+ Create ledger (Alt+C)".
 */

const recentByScope = new Map<string, string[]>();

function readRecent(scope: string): string[] {
  return recentByScope.get(scope) || [];
}

export type LedgerPickerItem = PickerLedgerLike &
  Partial<Pick<Ledger, 'localName' | 'alias' | 'gstin' | 'phone' | 'isBankOrCash'>>;

export interface LedgerPickerProps {
  voucherType?: string;
  field?: PickerField;
  /** Optional group name(s) filter (e.g. 'Duties & Taxes'). */
  groupFilter?: string | string[];
  ledgers: LedgerPickerItem[];
  groups?: PickerGroupLike[];
  value: string;
  onChange: (id: string) => void;
  /** Ledgers already filled stay offered even when a filter would hide them. */
  keepIds?: string[];
  otherSideLedgerId?: string;
  preferCashBank?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  id?: string;
  gridId?: string;
  gridRow?: number;
  gridCol?: number;
  autoFocus?: boolean;
  onEnter?: () => void;
  onTab?: () => void;
  onEsc?: () => void;
  onBackspace?: () => void;
  /** Invoked when user clicks "+ Create ledger (Alt+C)". */
  onAltC?: () => void;
  /** Optional helper wired by screens that have AppContext.openMasterModal. */
  onCreateLedger?: (onCreated: (newId: string, newName: string) => void) => void;
  onAlter?: (id: string) => void;
  recentScope?: string;
  openOnFocus?: boolean;
  disabled?: boolean;
}

export const LedgerPicker: React.FC<LedgerPickerProps> = ({
  voucherType = 'All',
  field = 'line',
  groupFilter,
  ledgers,
  groups = [],
  value,
  onChange,
  keepIds = [],
  otherSideLedgerId,
  preferCashBank = false,
  placeholder = 'Type to search ledger...',
  ariaLabel,
  className = '',
  id,
  gridId,
  gridRow,
  gridCol,
  autoFocus = false,
  onEnter,
  onTab,
  onEsc,
  onBackspace,
  onAltC,
  onCreateLedger,
  onAlter,
  recentScope = 'ledgers',
  openOnFocus = true,
  disabled = false
}) => {
  const { tm } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => readRecent(recentScope));
  const rootRef = useRef<HTMLDivElement>(null);

  const allowed = useMemo(() => {
    const base = getPickerLedgers({
      voucherType,
      field,
      groupFilter,
      ledgers,
      groups,
      otherSideLedgerId,
      showAll
    });
    const pinned = value ? [value, ...keepIds] : keepIds;
    const extras = pinned
      .map((pid) => ledgers.find((ledger) => ledger.id === pid))
      .filter((ledger): ledger is LedgerPickerItem => Boolean(ledger) && !base.some((l) => l.id === ledger!.id));
    return [...base, ...extras];
  }, [voucherType, field, groupFilter, ledgers, groups, otherSideLedgerId, showAll, keepIds, value]);

  const options = useMemo(() => {
    const ordered = orderByRecent(allowed, recent);
    const prioritized = preferCashBank
      ? [...ordered.filter((l) => l.isBankOrCash), ...ordered.filter((l) => !l.isBankOrCash)]
      : ordered;
    return prioritized.map((ledger) => {
      const rawGroup = groupNameFor(ledger, groups);
      const grpLocal = (groups.find((g) => g.id === ledger.groupId) as { localName?: string } | undefined)?.localName;
      const localizedLedger = tm(ledger.name, ledger.localName);
      const localizedGroup = rawGroup ? tm(rawGroup, grpLocal) : undefined;
      return {
        id: ledger.id,
        label: localizedLedger,
        subLabel: localizedGroup,
        badge: ledger.alias || (preferCashBank && ledger.isBankOrCash ? 'Bank/Cash' : undefined),
        searchText: ledgerSearchText(ledger, [localizedLedger, rawGroup || '', localizedGroup || ''])
      };
    });
  }, [allowed, recent, preferCashBank, groups, tm]);

  const handleChange = useCallback(
    (selectedId: string) => {
      setRecent((current) => {
        const next = rememberRecent(current, selectedId);
        recentByScope.set(recentScope, next);
        return next;
      });
      setShowAll(false);
      onChange(selectedId);
    },
    [onChange, recentScope]
  );

  const handleAltC = useMemo(() => {
    if (onAltC) return onAltC;
    if (onCreateLedger) {
      return () => onCreateLedger((newId) => handleChange(newId));
    }
    return undefined;
  }, [onAltC, onCreateLedger, handleChange]);

  const handleShowAll = useCallback(() => {
    setShowAll(true);
  }, []);

  useShortcut({
    scope: 'voucher',
    includeGlobal: false,
    handlers: {
      ledger_show_all: () => {
        if (rootRef.current?.contains(document.activeElement)) {
          handleShowAll();
        }
      }
    }
  });

  return (
    <div ref={rootRef} className="w-full">
      <SearchableSelect
        id={id}
        value={value}
        options={options}
        onChange={handleChange}
        placeholder={placeholder}
        ariaLabel={ariaLabel}
        className={className}
        gridId={gridId}
        gridRow={gridRow}
        gridCol={gridCol}
        autoFocus={autoFocus}
        openOnFocus={openOnFocus}
        disabled={disabled}
        onEnter={onEnter}
        onTab={onTab}
        onEsc={onEsc}
        onBackspace={onBackspace}
        onAltC={handleAltC}
        onAlter={onAlter}
        onShowAll={handleShowAll}
      />
      {showAll && (
        <div className="text-warning text-xs mt-0.5">
          Showing all ledgers for this field. Pick one to return to the filtered list.
        </div>
      )}
    </div>
  );
};
