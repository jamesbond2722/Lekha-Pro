import React, { useMemo, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { CheckCircle2, Copy, FileDown, Pencil, Plus, Printer, Receipt, X } from 'lucide-react';
import { Voucher, VoucherType } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';
import { saveVoucherAsPdf } from '../../utils/invoicePdfHelper';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';

interface VoucherSavedPromptProps {
  isOpen: boolean;
  voucherType: VoucherType;
  voucherNumber: string;
  savedVoucher?: Voucher | null;
  onPrint?: (mode: 'taxInvoice' | 'thermal') => void;
  onAlterVoucher?: (voucher: Voucher) => void;
  onNewVoucher: () => void;
  onClose: () => void;
}

export const VoucherSavedPrompt: React.FC<VoucherSavedPromptProps> = ({
  isOpen,
  voucherType,
  voucherNumber,
  savedVoucher,
  onPrint,
  onAlterVoucher,
  onNewVoucher,
  onClose
}) => {
  const { tr } = useTranslation();
  const actionsRef = React.useRef<HTMLDivElement>(null);
  const [waCopied, setWaCopied] = useState(false);
  const [pdfSaving, setPdfSaving] = useState(false);

  const keyHandlers = useMemo(() => {
    const moveAction = (delta: number) => (e: KeyboardEvent) => {
      if (!actionsRef.current) return false;
      const btns = Array.from(actionsRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
      if (idx >= 0) {
        e.preventDefault();
        btns[(idx + delta + btns.length) % btns.length]?.focus();
        return true;
      }
      return false;
    };
    const triggerAlter = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.altKey && savedVoucher && onAlterVoucher) {
        e.preventDefault();
        onAlterVoucher(savedVoucher);
        return true;
      }
      return false;
    };
    const triggerPrint = (e: KeyboardEvent) => {
      if (e.altKey && onPrint && savedVoucher) {
        e.preventDefault();
        onPrint('taxInvoice');
        return true;
      }
      return false;
    };
    return {
      ArrowLeft: moveAction(-1),
      ArrowRight: moveAction(1),
      e: triggerAlter,
      E: triggerAlter,
      p: triggerPrint,
      P: triggerPrint
    };
  }, [onPrint, onAlterVoucher, savedVoucher]);

  const isSales = voucherType === 'Sales';

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      onConfirm={onNewVoucher}
      ariaLabel={tr('Voucher Posted Successfully!')}
      maxWidthClass="max-w-lg"
      panelClassName="border-2 border-success"
      keyHandlers={keyHandlers}
    >
      <div className="p-6 text-fg">
        <div className="flex items-center space-x-3 text-success mb-2">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <h3 className="text-base font-bold text-fg font-mono uppercase">
            {tr('Voucher Posted Successfully!')}
          </h3>
        </div>

        <p className="text-xs text-fg-muted leading-relaxed font-mono">
          <span className="text-success font-bold">{tr(voucherType)}</span> ({voucherNumber || savedVoucher?.voucherNumber}) — {tr('Recorded in accounts and inventory.')}
        </p>

        <div ref={actionsRef} className="mt-6 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
          <div className="flex flex-wrap items-center gap-2">
            {onPrint && savedVoucher && (
              <>
                <button
                  type="button"
                  onClick={() => onPrint('taxInvoice')}
                  className="px-3.5 py-2 rounded bg-app hover:border-accent border border-line text-fg text-xs font-bold flex items-center space-x-1.5 focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <Printer className="w-3.5 h-3.5 text-accent" />
                  <span>{tr('Print / Share (Alt+P)')}</span>
                </button>
                {isSales && (
                  <>
                    <button
                      type="button"
                      onClick={() => onPrint('thermal')}
                      className="px-3 py-2 rounded bg-app hover:border-accent border border-line text-fg text-xs font-semibold flex items-center space-x-1 focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <Receipt className="w-3.5 h-3.5 text-accent" />
                      <span>{tr('POS Slip')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={pdfSaving}
                      onClick={() => {
                        setPdfSaving(true);
                        void saveVoucherAsPdf(savedVoucher, 'A4').finally(() => setPdfSaving(false));
                      }}
                      className="px-3 py-2 rounded bg-app hover:border-accent border border-line text-fg text-xs font-semibold flex items-center space-x-1 focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <FileDown className="w-3.5 h-3.5 text-accent" />
                      <span>{tr(pdfSaving ? 'Saving PDF...' : 'Save PDF')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const party = savedVoucher.partyName || 'Customer';
                        const msg = `${voucherType} #${savedVoucher.voucherNumber}\nDate: ${formatDateToDisplay(savedVoucher.date)}\nParty: ${party}\nAmount: ${formatPaise(savedVoucher.totalAmountPaise || 0)}`;
                        void copyText(msg);
                        setWaCopied(true);
                        setTimeout(() => setWaCopied(false), 2000);
                      }}
                      className="px-3 py-2 rounded bg-app hover:border-accent border border-line text-fg text-xs font-semibold flex items-center space-x-1 focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <Copy className="w-3.5 h-3.5 text-accent" />
                      <span>{tr(waCopied ? 'Copied!' : 'Copy WhatsApp')}</span>
                    </button>
                  </>
                )}
              </>
            )}
            {savedVoucher && onAlterVoucher && (
              <button
                type="button"
                onClick={() => onAlterVoucher(savedVoucher)}
                className="px-3 py-2 rounded bg-app hover:border-accent border border-line text-fg text-xs font-semibold flex items-center space-x-1 focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <Pencil className="w-3.5 h-3.5 text-accent" />
                <span>{tr('Alter Saved (E)')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded bg-surface hover:bg-app text-fg-muted text-xs font-semibold flex items-center space-x-1 border border-line focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <X className="w-3.5 h-3.5" />
              <span>{tr('Close (Esc)')}</span>
            </button>

            <button
              type="button"
              autoFocus
              onClick={onNewVoucher}
              className="px-4 py-2 rounded bg-surface hover:bg-app text-fg text-xs font-bold flex items-center space-x-1.5 shadow-md ring-2 ring-success focus:outline-none"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('New')} {tr(voucherType)} (Ctrl+Enter)</span>
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
