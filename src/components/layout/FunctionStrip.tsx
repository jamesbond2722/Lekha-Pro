import React from 'react';
import { useApp } from '../../context/AppContext';
import { buildFunctionStrip } from './functionStripItems';

/**
 * The slim function-key strip at the bottom of the window (Design D2.1).
 * Every key is also a button, so the strip works with a mouse and with Tab.
 */
export const FunctionStrip: React.FC = () => {
  const {
    activeView,
    setActiveView,
    openVoucherModal,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    isVoucherModalOpen,
    voucherModalType
  } = useApp();

  const items = buildFunctionStrip(
    {
      activeView,
      isVoucherOpen: isVoucherModalOpen,
      voucherType: voucherModalType
    },
    {
      openDate: () => setIsDateModalOpen(true),
      openPeriod: () => setIsPeriodModalOpen(true),
      openCompany: () => setIsCompanyModalOpen(true),
      openVoucher: (type) => openVoucherModal(type as any),
      openFeatures: () => setActiveView('features'),
      openConfigure: () => setActiveView('plugins'),
      goHome: () => setActiveView('dashboard')
    }
  );

  return (
    <nav
      aria-label="Function keys"
      className="h-9 shrink-0 bg-surface border-t border-line flex items-stretch overflow-x-auto select-none"
    >
      {items.map((item) => (
        <button
          key={item.keyLabel}
          type="button"
          onClick={item.onClick}
          aria-label={`${item.label} (${item.keyLabel})`}
          className={`flex items-center space-x-1.5 px-2.5 text-xs border-r border-line transition whitespace-nowrap ${
            item.active
              ? 'bg-accent text-accent-fg font-bold'
              : 'text-fg-secondary hover:bg-app hover:text-fg'
          }`}
        >
          <span
            className={`font-mono text-xs font-bold ${
              item.active ? 'text-accent-fg' : 'text-accent'
            }`}
          >
            {item.keyLabel}
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
};
