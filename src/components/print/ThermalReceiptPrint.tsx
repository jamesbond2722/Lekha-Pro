import React from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { Printer, X } from 'lucide-react';

export const ThermalReceiptPrint: React.FC = () => {
  const { printVoucher, setPrintVoucher, printMode, activeCompany, pluginSettings } = useApp();

  if (!printVoucher || printMode !== 'thermal') return null;

  const vch = printVoucher;
  const is80mm = pluginSettings.thermalPaperWidth === '80mm';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 text-white rounded-xl shadow-2xl flex flex-col overflow-hidden max-h-[92vh]">
        {/* Controls Bar */}
        <div className="bg-[#1B3A5B] px-4 py-2.5 flex items-center justify-between border-b border-[#2C4F76] print:hidden">
          <div className="text-xs font-mono font-bold uppercase text-amber-300">
            Thermal POS Receipt ({pluginSettings.thermalPaperWidth})
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrint}
              className="flex items-center space-x-1.5 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1 rounded text-xs font-bold transition shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Thermal</span>
            </button>
            <button
              onClick={() => setPrintVoucher(null)}
              className="p-1 rounded text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Thermal Print Slip */}
        <div className="p-6 bg-slate-800 overflow-y-auto flex justify-center">
          <div 
            id="print-area" 
            className={`bg-white text-black p-4 font-mono text-[11px] leading-tight shadow-md select-text ${is80mm ? 'w-[300px]' : 'w-[230px]'}`}
          >
            {/* Header */}
            <div className="text-center space-y-1 pb-2 border-b border-dashed border-black">
              <h2 className="font-extrabold text-sm uppercase">{activeCompany?.name}</h2>
              <p className="text-[10px] text-gray-700">{activeCompany?.address}</p>
              <p className="text-[10px]">GSTIN: {activeCompany?.gstin}</p>
              <p className="text-[10px]">Tel: {activeCompany?.phone}</p>
            </div>

            {/* Receipt Meta */}
            <div className="py-2 border-b border-dashed border-black space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span>Receipt:</span>
                <strong>{vch.voucherNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{formatDateToDisplay(vch.date)}</span>
              </div>
              <div className="flex justify-between">
                <span>Party:</span>
                <span className="truncate max-w-[140px]">{vch.partyName || 'Counter Cash'}</span>
              </div>
            </div>

            {/* Line Items */}
            <div className="py-2 border-b border-dashed border-black">
              <div className="flex justify-between font-bold pb-1 text-[10px]">
                <span>Item</span>
                <span>Qty x Rate</span>
                <span>Amt (₹)</span>
              </div>

              <div className="space-y-1">
                {vch.stockEntries && vch.stockEntries.length > 0 ? (
                  vch.stockEntries.map((se, i) => (
                    <div key={i} className="text-[10px]">
                      <div className="font-semibold truncate">{se.itemName}</div>
                      <div className="flex justify-between text-gray-700">
                        <span>{se.qty} {se.unitSymbol} x {formatPaise(se.ratePaise, false)}</span>
                        <span>{formatPaise(se.amountPaise, false)}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  vch.entries.filter(e => e.type === 'Cr').map((ent, i) => (
                    <div key={i} className="flex justify-between text-[10px]">
                      <span className="truncate max-w-[120px]">{ent.ledgerName}</span>
                      <span>{formatPaise(ent.amountPaise, false)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Totals */}
            <div className="py-2 border-b border-dashed border-black space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatPaise(vch.subtotalPaise)}</span>
              </div>
              {vch.cgstTotalPaise > 0 && (
                <div className="flex justify-between text-gray-700">
                  <span>CGST:</span>
                  <span>{formatPaise(vch.cgstTotalPaise)}</span>
                </div>
              )}
              {vch.sgstTotalPaise > 0 && (
                <div className="flex justify-between text-gray-700">
                  <span>SGST:</span>
                  <span>{formatPaise(vch.sgstTotalPaise)}</span>
                </div>
              )}
              {vch.igstTotalPaise > 0 && (
                <div className="flex justify-between text-gray-700">
                  <span>IGST:</span>
                  <span>{formatPaise(vch.igstTotalPaise)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-sm pt-1 border-t border-black">
                <span>NET TOTAL:</span>
                <span>{formatPaise(vch.totalAmountPaise)}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-3 space-y-1 text-[10px]">
              <p className="font-bold">*** THANK YOU! VISIT AGAIN ***</p>
              <p className="text-[9px] text-gray-500">Powered by LekhaPro 100% Offline</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
