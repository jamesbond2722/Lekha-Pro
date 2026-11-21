import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Calendar, 
  Building2,
  ArrowLeftRight, 
  ArrowDownLeft, 
  ArrowUpRight, 
  FileText, 
  ShoppingBag, 
  ShoppingCart, 
  Sliders, 
  Settings,
  Search, 
  Undo2 
} from 'lucide-react';

export const FunctionRibbon: React.FC = () => {
  const { 
    openVoucherModal, 
    setIsDateModalOpen, 
    setIsCompanyModalOpen,
    isCompanyModalOpen,
    setIsGoToModalOpen, 
    setActiveView, 
    activeView,
    isVoucherModalOpen,
    voucherModalType
  } = useApp();

  const buttons = [
    {
      key: 'F2',
      label: 'Date',
      desc: 'Set Date',
      icon: Calendar,
      color: 'hover:bg-[#1C3E60] text-amber-300',
      active: false,
      onClick: () => setIsDateModalOpen(true)
    },
    {
      key: 'F3',
      label: 'Company',
      desc: 'Select Co.',
      icon: Building2,
      color: 'hover:bg-[#1C3E60] text-amber-400',
      active: isCompanyModalOpen,
      onClick: () => setIsCompanyModalOpen(true)
    },
    {
      key: 'F4',
      label: 'Contra',
      desc: 'Bank/Cash',
      icon: ArrowLeftRight,
      color: 'hover:bg-[#1C3E60] text-sky-400',
      active: isVoucherModalOpen && voucherModalType === 'Contra',
      onClick: () => openVoucherModal('Contra')
    },
    {
      key: 'F5',
      label: 'Payment',
      desc: 'Money Out',
      icon: ArrowUpRight,
      color: 'hover:bg-[#1C3E60] text-rose-400',
      active: isVoucherModalOpen && voucherModalType === 'Payment',
      onClick: () => openVoucherModal('Payment')
    },
    {
      key: 'F6',
      label: 'Receipt',
      desc: 'Money In',
      icon: ArrowDownLeft,
      color: 'hover:bg-[#1C3E60] text-emerald-400',
      active: isVoucherModalOpen && voucherModalType === 'Receipt',
      onClick: () => openVoucherModal('Receipt')
    },
    {
      key: 'F7',
      label: 'Journal',
      desc: 'Adjustment',
      icon: FileText,
      color: 'hover:bg-[#1C3E60] text-purple-400',
      active: isVoucherModalOpen && voucherModalType === 'Journal',
      onClick: () => openVoucherModal('Journal')
    },
    {
      key: 'F8',
      label: 'Sales',
      desc: 'Tax Invoice',
      icon: ShoppingBag,
      color: 'hover:bg-[#1C3E60] text-emerald-300',
      active: isVoucherModalOpen && voucherModalType === 'Sales',
      onClick: () => openVoucherModal('Sales')
    },
    {
      key: 'F9',
      label: 'Purchase',
      desc: 'Vendor Bill',
      icon: ShoppingCart,
      color: 'hover:bg-[#1C3E60] text-orange-400',
      active: isVoucherModalOpen && voucherModalType === 'Purchase',
      onClick: () => openVoucherModal('Purchase')
    },
    {
      key: 'Alt+F5',
      label: 'Debit Note',
      desc: 'Purch. Return',
      icon: ArrowUpRight,
      color: 'hover:bg-[#1C3E60] text-amber-300',
      active: isVoucherModalOpen && voucherModalType === 'Debit Note',
      onClick: () => openVoucherModal('Debit Note')
    },
    {
      key: 'Alt+F6',
      label: 'Credit Note',
      desc: 'Sales Return',
      icon: ArrowDownLeft,
      color: 'hover:bg-[#1C3E60] text-emerald-300',
      active: isVoucherModalOpen && voucherModalType === 'Credit Note',
      onClick: () => openVoucherModal('Credit Note')
    },
    {
      key: 'F11',
      label: 'Features',
      desc: 'Modules/Setup',
      icon: Sliders,
      color: 'hover:bg-[#1C3E60] text-[#F7B500]',
      active: activeView === 'features',
      onClick: () => setActiveView('features')
    },
    {
      key: 'F12',
      label: 'Configure',
      desc: 'Options',
      icon: Settings,
      color: 'hover:bg-[#1C3E60] text-sky-300',
      active: false,
      onClick: () => setActiveView('plugins')
    },
    {
      key: 'Alt+G',
      label: 'Go To',
      desc: 'Search All',
      icon: Search,
      color: 'hover:bg-[#1C3E60] text-[#F7B500]',
      active: false,
      onClick: () => setIsGoToModalOpen(true)
    },
    {
      key: 'Esc',
      label: 'Back',
      desc: 'Dashboard',
      icon: Undo2,
      color: 'hover:bg-[#852222] text-slate-300 hover:text-white',
      active: activeView === 'dashboard',
      onClick: () => setActiveView('dashboard')
    }
  ];

  return (
    <aside className="w-24 bg-[#0D2137] border-l border-[#2C4F76] flex flex-col items-stretch py-2 select-none shadow-lg z-10 shrink-0 overflow-y-auto">
      <div className="text-xs uppercase font-mono tracking-wider text-slate-400 text-center font-bold pb-2 border-b border-[#1B3A5B] mb-1">
        Ribbon
      </div>
      <div className="flex-1 flex flex-col space-y-1 px-1.5">
        {buttons.map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.key}
              onClick={btn.onClick}
              className={`group flex flex-col items-center justify-center py-1.5 px-1 rounded border transition-all text-center relative ${
                btn.active
                  ? 'bg-[#F7B500] text-slate-950 font-bold border-[#F7B500] shadow-md ring-2 ring-amber-400/50'
                  : `bg-[#132C4A] border-[#22456C] text-slate-200 ${btn.color}`
              }`}
            >
              <div className="flex items-center space-x-1">
                <span className={`text-xs font-mono font-bold ${btn.active ? 'text-slate-950' : 'text-[#F7B500]'}`}>
                  {btn.key}
                </span>
              </div>
              <Icon className={`w-4 h-4 my-0.5 ${btn.active ? 'text-slate-950' : ''}`} />
              <span className={`text-xs font-medium leading-none ${btn.active ? 'text-slate-950 font-bold' : 'text-slate-200'}`}>
                {btn.label}
              </span>
              <span className={`text-[9px] leading-tight ${btn.active ? 'text-slate-800' : 'text-slate-400'}`}>
                {btn.desc}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
