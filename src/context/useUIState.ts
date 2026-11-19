import { useState } from 'react';
import { Voucher, VoucherType } from '../types';
import { getTodayIsoString } from '../utils/formatters';
import { loadDataSync } from '../services/storage';

export type AppView = 
  | 'dashboard' 
  | 'vouchers' 
  | 'daybook' 
  | 'trialBalance' 
  | 'pnl' 
  | 'balanceSheet' 
  | 'stockSummary' 
  | 'gstSummary' 
  | 'masters' 
  | 'xmlMigration' 
  | 'plugins';

export function useUIState() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [isVisualMode, setIsVisualMode] = useState<boolean>(() => {
    const d = loadDataSync();
    return d.pluginSettings?.defaultVisualMode ?? true;
  });
  const [currentDate, setCurrentDate] = useState<string>(getTodayIsoString());

  // Voucher modal state
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState<boolean>(false);
  const [voucherModalType, setVoucherModalType] = useState<VoucherType>('Sales');
  const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null);

  // Master modal state
  const [isMasterModalOpen, setIsMasterModalOpen] = useState<boolean>(false);
  const [masterModalType, setMasterModalType] = useState<'ledger' | 'stockItem'>('ledger');

  // Navigation & Utility modals
  const [isGoToModalOpen, setIsGoToModalOpen] = useState<boolean>(false);
  const [isDateModalOpen, setIsDateModalOpen] = useState<boolean>(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState<boolean>(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState<boolean>(false);

  // Print modal state
  const [printVoucher, setPrintVoucher] = useState<Voucher | null>(null);
  const [printMode, setPrintMode] = useState<'taxInvoice' | 'thermal'>('taxInvoice');

  const openVoucherModal = (type: VoucherType, voucherToEdit?: Voucher) => {
    setVoucherModalType(type);
    setEditingVoucher(voucherToEdit || null);
    setIsVoucherModalOpen(true);
  };

  const closeVoucherModal = () => {
    setIsVoucherModalOpen(false);
    setEditingVoucher(null);
  };

  const openMasterModal = (type: 'ledger' | 'stockItem') => {
    setMasterModalType(type);
    setIsMasterModalOpen(true);
  };

  const closeMasterModal = () => {
    setIsMasterModalOpen(false);
  };

  return {
    activeView,
    setActiveView,
    isVisualMode,
    setIsVisualMode,
    currentDate,
    setCurrentDate,

    isVoucherModalOpen,
    voucherModalType,
    editingVoucher,
    openVoucherModal,
    closeVoucherModal,

    isMasterModalOpen,
    masterModalType,
    openMasterModal,
    closeMasterModal,

    isGoToModalOpen,
    setIsGoToModalOpen,
    isDateModalOpen,
    setIsDateModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    isCompanyModalOpen,
    setIsCompanyModalOpen,

    printVoucher,
    setPrintVoucher,
    printMode,
    setPrintMode
  };
}

export type UIStateReturn = ReturnType<typeof useUIState>;
