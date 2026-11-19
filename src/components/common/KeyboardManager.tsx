import React, { useEffect } from 'react';
import { useApp } from '../../context/AppContext';

export const KeyboardManager: React.FC = () => {
  const { 
    openVoucherModal, 
    setIsGoToModalOpen, 
    setIsDateModalOpen, 
    setActiveView, 
    closeVoucherModal, 
    closeMasterModal,
    setIsGoToModalOpen: setGoTo,
    isVoucherModalOpen,
    isMasterModalOpen,
    isGoToModalOpen,
    isDateModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    openMasterModal
  } = useApp();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if typing inside an input/textarea UNLESS it's a specific function key or Alt+G / Alt+C
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';

      // Alt + G: Global Go To Search
      if (e.altKey && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        setIsGoToModalOpen(true);
        return;
      }

      // Alt + C: Inline Master Creation (Ledger/Stock Item)
      if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        openMasterModal('ledger');
        return;
      }

      // Function keys
      if (e.key === 'F2') {
        e.preventDefault();
        setIsDateModalOpen(true);
        return;
      }

      if (e.key === 'F4') {
        e.preventDefault();
        openVoucherModal('Contra');
        return;
      }

      if (e.key === 'F5') {
        e.preventDefault();
        openVoucherModal('Payment');
        return;
      }

      if (e.key === 'F6') {
        e.preventDefault();
        openVoucherModal('Receipt');
        return;
      }

      if (e.key === 'F7') {
        e.preventDefault();
        openVoucherModal('Journal');
        return;
      }

      if (e.key === 'F8') {
        e.preventDefault();
        openVoucherModal('Sales');
        return;
      }

      if (e.key === 'F9') {
        e.preventDefault();
        openVoucherModal('Purchase');
        return;
      }

      if (e.key === 'F11') {
        e.preventDefault();
        setActiveView('plugins');
        return;
      }

      // Escape: Close any open modal or go back
      if (e.key === 'Escape') {
        if (isVoucherModalOpen) {
          closeVoucherModal();
          return;
        }
        if (isMasterModalOpen) {
          closeMasterModal();
          return;
        }
        if (isGoToModalOpen) {
          setIsGoToModalOpen(false);
          return;
        }
        if (isDateModalOpen) {
          setIsDateModalOpen(false);
          return;
        }
        if (isShortcutsModalOpen) {
          setIsShortcutsModalOpen(false);
          return;
        }
        // If no modal open, return to dashboard
        setActiveView('dashboard');
        return;
      }

      // Single-letter shortcuts on the Gateway when no input is focused and no modal open
      if (!isInput && !isVoucherModalOpen && !isMasterModalOpen && !isGoToModalOpen && !isDateModalOpen) {
        const k = e.key.toUpperCase();
        switch (k) {
          case 'C':
            openMasterModal('ledger');
            break;
          case 'A':
            setActiveView('masters');
            break;
          case 'V':
            openVoucherModal('Sales');
            break;
          case 'D':
            setActiveView('daybook');
            break;
          case 'B':
            setActiveView('balanceSheet');
            break;
          case 'P':
            setActiveView('pnl');
            break;
          case 'T':
            setActiveView('trialBalance');
            break;
          case 'S':
            setActiveView('stockSummary');
            break;
          case 'G':
            setActiveView('gstSummary');
            break;
          case 'U':
            setActiveView('xmlMigration');
            break;
          case '?':
            setIsShortcutsModalOpen(true);
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    openVoucherModal, 
    setIsGoToModalOpen, 
    setIsDateModalOpen, 
    setActiveView, 
    closeVoucherModal, 
    closeMasterModal,
    isVoucherModalOpen,
    isMasterModalOpen,
    isGoToModalOpen,
    isDateModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    openMasterModal
  ]);

  return null;
};
