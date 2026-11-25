import React, { useCallback, useMemo, useState } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { Ledger } from '../../types';
import {
  PickerField,
  PickerGroupLike,
  getPickerLedgers,
  groupNameFor
} from '../../shared/ledgerPickerRules';
import { ledgerSearchText, orderByRecent, rememberRecent } from '../../shared/ledgerSearch';

/**
 * The one ledger picker used by both the Classic Dr/Cr grid and Guided Mode.
 * It applies the voucher rules, searches name / Alias / GSTIN / phone, puts the
 * ledgers already used this session first, and offers Alt+F to show everything.
 */

const recentByScope = new Map<string, string[]>();

function readRecent(scope: string): string[] {
  return recentByScope.get(scope) || [];
}

interface LedgerPickerProps {
  voucherType: string;
  field?: PickerField;
  ledgers: Ledger[];
  groups: PickerGroupLike[];
  value: string;
  onChange: (id: string) => void;
  /** Ledgers already filled on the voucher stay offered even when the rule hides them. */
  keepIds?: string[];
  otherSideLedgerId?: string;
  placeholder?: string;
  className?: string;
  gridId?: string;
  gridRow?: number;
  gridCol?: number;
  autoFocus?: boolean;
  onEnter?: () => void;
  onEsc?: () => void;
  onAltC?: () => void;
  recentScope?: string;
}

export const LedgerPicker: React.FC<LedgerPickerProps> = ({
  voucherType,
  field = 'line',
  ledgers,
  groups,
  value,
  onChange,
  keepIds = [],
  otherSideLedgerId,
  placeholder = 'Type to search ledger...',
  className = '',
  gridId,
  gridRow,
  gridCol,
  autoFocus = false,
  onEnter,
  onEsc,
  onAltC,
  recentScope = 'ledgers'
}) => {
  const [showAll, setShowAll] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => readRecent(recentScope));

  const allowed = useMemo(() => {
    const base = getPickerLedgers({
      voucherType,
      field,
      ledgers,
      groups,
      otherSideLedgerId,
      showAll
    });
    // A chosen ledger is kept visible so the line never goes blank.
    const extras = keepIds
      .map((id) => ledgers.find((ledger) => ledger.id === id))
      .filter((ledger): ledger is Ledger => Boolean(ledger) && !base.some((l) => l.id === ledger!.id));
    return [...base, ...extras];
  }, [voucherType, field, ledgers, groups, otherSideLedgerId, showAll, keepIds]);

  const options = useMemo(
    () =>
      orderByRecent(allowed, recent).map((ledger) => ({
        id: ledger.id,
        label: ledger.name,
        subLabel: groupNameFor(ledger, groups) || undefined,
        badge: ledger.alias || undefined,
        searchText: ledgerSearchText(ledger)
      })),
    [allowed, recent, groups]
  );

  const handleChange = useCallback(
    (id: string) => {
      setRecent((current) => {
        const next = rememberRecent(current, id);
        recentByScope.set(recentScope, next);
        return next;
      });
      setShowAll(false);
      onChange(id);
    },
    [onChange, recentScope]
  );

  const handleShowAll = useCallback(() => {
    setShowAll(true);
    // The escape is recorded so a bypassed rule can be traced in the session log.
    console.info('[ledger-picker] all ledgers shown', {
      voucherType,
      field,
      scope: recentScope,
      at: new Date().toISOString()
    });
  }, [voucherType, field, recentScope]);

  return (
    <div className="w-full">
      <SearchableSelect
        value={value}
        options={options}
        onChange={handleChange}
        placeholder={placeholder}
        className={className}
        gridId={gridId}
        gridRow={gridRow}
        gridCol={gridCol}
        autoFocus={autoFocus}
        onEnter={onEnter}
        onEsc={onEsc}
        onAltC={onAltC}
        onShowAll={handleShowAll}
      />
      {showAll && (
        <div className="text-warning text-xs mt-0.5">
          Showing all ledgers for this field. Pick one to return to the normal list.
        </div>
      )}
    </div>
  );
};
