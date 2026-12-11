import React, { useCallback, useRef, useState } from 'react';
import { AlterMasterModal } from './AlterMasterModal';
import { useApp } from '../../context/AppContext';

type Target = { kind: 'ledger' | 'stockItem'; id: string } | null;

export function useAlterMaster() {
  const { ledgers = [], stockItems = [], refreshData } = useApp();
  const [target, setTarget] = useState<Target>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const open = useCallback((kind: 'ledger' | 'stockItem', id: string) => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setTarget({ kind, id });
  }, []);

  const close = useCallback(() => {
    setTarget(null);
    const el = returnFocusRef.current;
    requestAnimationFrame(() => el?.focus?.());
  }, []);

  const alterLedger = useCallback((id: string) => {
    const found = ledgers.find((l) => l.id === id);
    if (!found || found.isReserved) return;
    open('ledger', id);
  }, [ledgers, open]);

  const alterStockItem = useCallback((id: string) => {
    const found = stockItems.find((s) => s.id === id);
    if (!found) return;
    open('stockItem', id);
  }, [stockItems, open]);

  const ledger = target?.kind === 'ledger' ? ledgers.find((l) => l.id === target.id) : undefined;
  const item = target?.kind === 'stockItem' ? stockItems.find((s) => s.id === target.id) : undefined;

  const modal = (ledger || item) ? (
    <AlterMasterModal
      isOpen
      ledgerToEdit={ledger}
      stockItemToEdit={item}
      onClose={close}
      onSaved={() => void refreshData()}
    />
  ) : null;

  return { alterLedger, alterStockItem, modal };
}
