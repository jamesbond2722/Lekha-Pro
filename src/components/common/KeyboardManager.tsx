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
    isVoucherModalOpen,
    isMasterModalOpen,
    isGoToModalOpen,
    isDateModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    openMasterModal,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome
  } = useApp();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Tab Navigation shortcuts (work everywhere, even inside inputs)
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          previousTab();
        } else {
          nextTab();
        }
        return;
      }

      if (e.ctrlKey && (e.key === 'w' || e.key === 'W')) {
        e.preventDefault();
        closeActiveTab();
        return;
      }

      if (e.altKey && e.key === '0') {
        e.preventDefault();
        jumpToHome();
        return;
      }

      if (e.altKey && e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const tabIdx = parseInt(e.key, 10) - 1;
        jumpToTabIndex(tabIdx);
        return;
      }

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

      // Function keys (F2 - F11)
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
        return;
      }

      // Single-letter shortcuts on the Gateway when no input is focused and no modal open
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';

      if (!isInput && !isVoucherModalOpen && !isMasterModalOpen && !isGoToModalOpen && !isDateModalOpen && !isShortcutsModalOpen) {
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
    openMasterModal,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome
  ]);

  return null;
};
