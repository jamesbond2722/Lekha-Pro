import React, { useEffect, useRef, useState } from 'react';
import { VoucherType } from '../../types';
import { comboFor } from '../../shortcuts/shortcutHints';
import {
  ShoppingBag,
  FileText,
  ShoppingCart,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  BookOpen,
  FileMinus,
  FilePlus,
  PackageOpen,
  CalendarClock,
  ChevronDown
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardQuickActionsProps {
  openVoucherModal: (type: VoucherType, voucherToEdit?: any, preset?: { partyLedgerId?: string }) => void;
  cashLedgerId?: string;
  onOpenRecurring?: () => void;
}

interface ActionItem {
  id: string;
  label: string;
  voucherType: VoucherType;
  preset?: { partyLedgerId?: string };
  hotkey?: string;
  desc: string;
  icon: React.ElementType;
}

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({
  openVoucherModal,
  cashLedgerId,
  onOpenRecurring
}) => {
  const { t, tr } = useTranslation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [moreOpen]);
  const actions: ActionItem[] = [
    {
      id: 'cash_sale',
      label: t('dashCashSale'),
      voucherType: 'Sales',
      preset: cashLedgerId ? { partyLedgerId: cashLedgerId } : undefined,
      desc: t('dashCashSaleDesc'),
      icon: ShoppingBag
    },
    {
      id: 'credit_invoice',
      label: t('dashCreditInvoice'),
      voucherType: 'Sales',
      hotkey: comboFor('f8_sales') || 'F8',
      desc: t('dashCreditInvoiceDesc'),
      icon: FileText
    },
    {
      id: 'purchase_bill',
      label: t('keyPurchase'),
      voucherType: 'Purchase',
      hotkey: comboFor('f9_purchase') || 'F9',
      desc: t('dashPurchaseDesc'),
      icon: ShoppingCart
    },
    {
      id: 'receive_money',
      label: t('navReceiveMoney'),
      voucherType: 'Receipt',
      hotkey: comboFor('f6_receipt') || 'F6',
      desc: t('dashReceiveMoneyDesc'),
      icon: ArrowDownLeft
    },
    {
      id: 'pay_supplier',
      label: t('dashPaySupplier'),
      voucherType: 'Payment',
      hotkey: comboFor('f5_payment') || 'F5',
      desc: t('dashPaySupplierDesc'),
      icon: ArrowUpRight
    }
  ];

  const secondaryActions: Array<{
    id: string;
    label: string;
    voucherType: VoucherType;
    hotkey: string;
    icon: React.ElementType;
  }> = [
    { id: 'contra', label: t('dashContraBankCash'), voucherType: 'Contra', hotkey: comboFor('f4_contra') || 'F4', icon: ArrowLeftRight },
    { id: 'journal', label: t('keyJournal'), voucherType: 'Journal', hotkey: comboFor('f7_journal') || 'F7', icon: BookOpen },
    { id: 'credit_note', label: t('dashCreditNote'), voucherType: 'Credit Note', hotkey: comboFor('alt_f6_credit_note') || 'Alt+F6', icon: FileMinus },
    { id: 'debit_note', label: t('dashDebitNote'), voucherType: 'Debit Note', hotkey: comboFor('alt_f5_debit_note') || 'Alt+F5', icon: FilePlus },
    { id: 'stock_journal', label: t('dashStockJournal'), voucherType: 'Stock Journal', hotkey: comboFor('alt_f7_stock_journal') || '', icon: PackageOpen }
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-sm font-semibold text-fg">{t('dashQuickActions')}</h2>
          <span className="text-xs text-fg-muted hidden sm:inline">{t('dashQuickActionsDesc')}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenRecurring && (
            <button
              type="button"
              onClick={onOpenRecurring}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface hover:bg-surface-subtle border border-line hover:border-accent text-xs text-fg-secondary hover:text-accent font-medium transition"
            >
              <CalendarClock className="w-3.5 h-3.5 text-accent" />
              <span>{t('dashRecurringBills')}</span>
            </button>
          )}

          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface hover:bg-surface-subtle border border-line hover:border-accent text-xs font-medium text-fg-secondary hover:text-fg transition"
            >
              <span>{tr('More Vouchers')}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {moreOpen && (
              <div
                role="menu"
                onKeyDown={(e) => e.key === 'Escape' && setMoreOpen(false)}
                className="absolute right-0 top-full mt-1 w-56 bg-surface border border-line rounded-xl shadow-xl z-40 py-1.5 text-fg"
              >
                {secondaryActions.map((sa) => {
                  const Icon = sa.icon;
                  return (
                    <button
                      key={sa.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreOpen(false);
                        openVoucherModal(sa.voucherType);
                      }}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-surface-subtle flex items-center justify-between gap-2 transition"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Icon className="w-3.5 h-3.5 text-accent" />
                        <span>{sa.label}</span>
                      </span>
                      <kbd className="text-[11px] px-1.5 py-0.5 rounded bg-app border border-line text-fg-muted">
                        {sa.hotkey}
                      </kbd>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.id}
              type="button"
              data-dash-focusable="true"
              onClick={() => openVoucherModal(act.voucherType, undefined, act.preset)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openVoucherModal(act.voucherType, undefined, act.preset);
                }
              }}
              tabIndex={0}
              className="bg-surface hover:bg-surface-subtle border border-line hover:border-accent shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-accent rounded-xl p-4 text-left transition group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between w-full">
                <div className="p-2 rounded-lg bg-accent-soft text-accent">
                  <Icon className="w-4 h-4" />
                </div>
                {act.hotkey && (
                  <kbd className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-surface-subtle border border-line text-fg-muted">
                    {act.hotkey}
                  </kbd>
                )}
              </div>

              <div className="mt-3">
                <div className="text-sm font-semibold text-fg group-hover:text-accent transition-colors">
                  {act.label}
                </div>
                <p className="text-xs text-fg-muted mt-0.5 leading-snug">
                  {act.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
