import React from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise, formatQty, formatDateToDisplay, numberToIndianWords } from '../../utils/formatters';
import { Printer, X } from 'lucide-react';
import { getVoucherPrintMeta } from './printDocumentConfig';
import { useInvoiceUpiUri } from './InvoiceHsnSummary';
import { QrCodeSvg } from '../../utils/qrCodeSvg';
import { sortEntriesDebitFirst } from '../vouchers/voucherGridHelpers';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

export const ThermalReceiptPrint: React.FC = () => {
  const { printVoucher, setPrintVoucher, printMode, setPrintMode, activeCompany, pluginSettings } = useApp();
  const { tm } = useTranslation();
  const isOpen = Boolean(printVoucher && printMode === 'thermal');
  const upiUri = useInvoiceUpiUri(isOpen, printVoucher, activeCompany);

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen || !printVoucher) return null;

  const vch = printVoucher;
  const meta = getVoucherPrintMeta(vch);
  const isSalesBill = vch.voucherType === 'Sales';
  const is80mm = pluginSettings.thermalPaperWidth === '80mm';

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={() => setPrintVoucher(null)}
      onConfirm={handlePrint}
      ariaLabel={isSalesBill ? `Thermal POS Receipt (${pluginSettings.thermalPaperWidth})` : `${meta.heading} (${pluginSettings.thermalPaperWidth} Slip)`}
      maxWidthClass="max-w-md"
      overlayClassName="overflow-y-auto print:p-0 print:bg-white"
      panelClassName="max-h-[92vh] print:border-0 print:shadow-none"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {/* Controls Bar */}
        <div className="bg-surface-subtle px-4 py-3 flex items-center justify-between gap-4 border-b border-line print:hidden">
          <div className="text-xs font-semibold text-fg">
            {isSalesBill ? `Thermal POS Receipt (${pluginSettings.thermalPaperWidth})` : `${meta.heading} (${pluginSettings.thermalPaperWidth} Slip)`}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setPrintMode('taxInvoice')}
              className="bg-surface hover:bg-app border border-line hover:border-accent text-fg px-3 py-1.5 rounded-lg text-xs font-semibold transition"
            >
              A4 Print View
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center space-x-1.5 bg-accent hover:opacity-95 text-accent-fg px-3.5 py-1.5 rounded-lg text-xs font-semibold transition shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print {pluginSettings.thermalPaperWidth}</span>
            </button>
            <button
              onClick={() => setPrintVoucher(null)}
              aria-label="Close thermal receipt preview"
              className="p-1.5 rounded-lg text-fg-muted hover:text-fg hover:bg-app transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thermal Print Slip */}
        <div className="p-6 bg-app overflow-y-auto flex justify-center print:p-0 print:bg-white">
          <div 
            id="print-area" 
            className={`bg-white text-black p-4 font-mono text-xs leading-tight shadow-md select-text ${is80mm ? 'w-[300px]' : 'w-[230px]'}`}
          >
            {/* Header */}
            <div className="text-center space-y-1 pb-2 border-b border-dashed border-black">
              <h2 className="font-extrabold text-sm uppercase">{activeCompany?.name}</h2>
              {activeCompany?.address && <p className="text-xs text-fg-secondary">{activeCompany.address}</p>}
              {activeCompany?.gstin && <p className="text-xs">GSTIN: {activeCompany.gstin}</p>}
              {activeCompany?.phone && <p className="text-xs">Tel: {activeCompany.phone}</p>}
              {!isSalesBill && <p className="text-xs font-bold uppercase pt-1">{meta.heading}</p>}
            </div>

            {/* Meta */}
            <div className="py-2 border-b border-dashed border-black space-y-0.5 text-xs">
              <div className="flex justify-between">
                <span>{meta.numberLabel}</span>
                <strong>{vch.voucherNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span>{meta.dateLabel}</span>
                <span>{formatDateToDisplay(vch.date)}</span>
              </div>
              <div className="flex justify-between">
                <span>{isSalesBill ? 'Party:' : meta.partyLabel}</span>
                <span className="truncate max-w-[140px]">
                  {vch.partyName || (isSalesBill ? 'Counter Cash' : vch.entries[0]?.ledgerName || '-')}
                </span>
              </div>
            </div>

            {isSalesBill ? (
              <div className="py-2 border-b border-dashed border-black">
                <div className="flex justify-between font-bold pb-1 text-xs">
                  <span>Item</span>
                  <span>Qty x Rate</span>
                  <span>Amt (₹)</span>
                </div>

                <div className="space-y-1">
                  {vch.stockEntries && vch.stockEntries.length > 0 ? (
                    vch.stockEntries.map((se, i) => (
                      <div key={i} className="text-xs">
                        <div className="font-semibold truncate">{se.itemName}</div>
                        <div className="flex justify-between text-fg-secondary">
                          <span>{formatQty(se.qtyMilli ?? (se.qty || 0) * 1000)} {se.unitSymbol} x {formatPaise(se.ratePaise, false)}</span>
                          <span>{formatPaise(se.amountPaise, false)}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    vch.entries.filter(e => e.type === 'Cr').map((ent, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <span className="truncate max-w-[160px]">{ent.ledgerName}</span>
                        <span>{formatPaise(ent.amountPaise, false)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="py-2 border-b border-dashed border-black space-y-1">
                <div className="flex justify-between font-bold pb-1 text-xs">
                  <span>Account</span>
                  <span>Dr/Cr · Amt (₹)</span>
                </div>
                {sortEntriesDebitFirst(vch.entries).map((ent, i) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="truncate max-w-[145px]">{tm(ent.ledgerName)}</span>
                    <span>{ent.type} {formatPaise(ent.amountPaise, false)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Totals */}
            <div className="py-2 border-b border-dashed border-black space-y-1 text-xs">
              {isSalesBill && (
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatPaise(vch.subtotalPaise)}</span>
                </div>
              )}
              {isSalesBill && vch.cgstTotalPaise > 0 && (
                <div className="flex justify-between text-fg-secondary">
                  <span>CGST:</span>
                  <span>{formatPaise(vch.cgstTotalPaise)}</span>
                </div>
              )}
              {isSalesBill && vch.sgstTotalPaise > 0 && (
                <div className="flex justify-between text-fg-secondary">
                  <span>SGST:</span>
                  <span>{formatPaise(vch.sgstTotalPaise)}</span>
                </div>
              )}
              {isSalesBill && vch.igstTotalPaise > 0 && (
                <div className="flex justify-between text-fg-secondary">
                  <span>IGST:</span>
                  <span>{formatPaise(vch.igstTotalPaise)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-sm pt-1 border-t border-black">
                <span>{isSalesBill ? 'NET TOTAL:' : 'TOTAL AMOUNT:'}</span>
                <span>{formatPaise(vch.totalAmountPaise)}</span>
              </div>
              <div className="pt-1 text-xs italic">
                {numberToIndianWords(vch.totalAmountPaise)}
              </div>
              {!isSalesBill && vch.narration && (
                <div className="pt-1 text-xs">
                  <span className="font-bold">Note: </span>
                  <span>{vch.narration}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="text-center pt-3 space-y-1.5 text-xs flex flex-col items-center">
              {(() => {
                const einvQr = String((vch as any).irnQrCode || vch.irn || '').trim();
                if (!einvQr) return null;
                return (
                  <div data-testid="thermal-einvoice-qr" className="flex flex-col items-center gap-1 pb-1">
                    <QrCodeSvg value={einvQr} size={76} label="e-Invoice QR Code" />
                    <span className="text-[10px]">e-Invoice IRN QR</span>
                  </div>
                );
              })()}
              {isSalesBill && upiUri && (
                <div className="flex flex-col items-center gap-1 pb-1">
                  <QrCodeSvg value={upiUri} size={76} label="Scan UPI QR to Pay" />
                  <span className="text-[10px]">Scan &amp; Pay via UPI</span>
                </div>
              )}
              {isSalesBill ? (
                <p className="font-bold">*** THANK YOU! VISIT AGAIN ***</p>
              ) : (
                <p className="font-bold pt-2">Authorised Signatory</p>
              )}
              <p className="text-[9px] text-fg-muted">Powered by LekhaPro 100% Offline</p>
            </div>
          </div>
        </div>
    </ModalShell>
  );
};
