import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  formatPaise, 
  numberToIndianWords, 
  formatDateToDisplay, 
  paiseToRupees 
} from '../../utils/formatters';
import { Printer, Share2, X, Download } from 'lucide-react';

export const TaxInvoicePrint: React.FC = () => {
  const { printVoucher, setPrintVoucher, printMode, activeCompany, pluginSettings } = useApp();

  if (!printVoucher || printMode !== 'taxInvoice') return null;

  const vch = printVoucher;

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsAppShare = () => {
    const partyName = vch.partyName || 'Customer';
    const amountStr = formatPaise(vch.totalAmountPaise);
    const invoiceNum = vch.voucherNumber;
    const compName = activeCompany?.name || 'LekhaPro';

    const text = encodeURIComponent(
      `Hello ${partyName},\n\n` +
      `Thank you for your business with *${compName}*.\n` +
      `Here are your Tax Invoice details:\n\n` +
      `📄 *Invoice No:* ${invoiceNum}\n` +
      `📅 *Date:* ${formatDateToDisplay(vch.date)}\n` +
      `💰 *Total Amount:* ${amountStr}\n\n` +
      (activeCompany?.bankAccountNumber 
        ? `🏦 *Bank Details for Payment:*\nBank: ${activeCompany.bankName}\nA/C: ${activeCompany.bankAccountNumber}\nIFSC: ${activeCompany.bankIfsc}\n\n`
        : '') +
      `Have a great day ahead!`
    );

    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white text-slate-900 rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Controls Bar (Hidden during print) */}
        <div className="bg-[#1B3A5B] text-white px-4 py-2.5 flex items-center justify-between shrink-0 print:hidden">
          <div className="text-xs font-mono font-bold uppercase tracking-wider flex items-center space-x-2">
            <span className="bg-[#F7B500] text-slate-950 px-2 py-0.5 rounded">TAX INVOICE</span>
            <span>{vch.voucherNumber}</span>
          </div>

          <div className="flex items-center space-x-2">
            {pluginSettings.whatsappShare && (
              <button
                onClick={handleWhatsAppShare}
                className="flex items-center space-x-1.5 bg-[#25D366] hover:bg-[#20ba5a] text-white px-3 py-1 rounded text-xs font-bold transition shadow"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>WhatsApp Share</span>
              </button>
            )}

            <button
              onClick={handlePrint}
              className="flex items-center space-x-1.5 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1 rounded text-xs font-bold transition shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice (A4)</span>
            </button>

            <button
              onClick={() => setPrintVoucher(null)}
              className="p-1 rounded text-slate-300 hover:text-white hover:bg-[#2C4F76]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Container */}
        <div id="print-area" className="p-6 overflow-y-auto font-sans text-xs bg-white text-black">
          {/* Header */}
          <div className="border-2 border-black p-4 space-y-3">
            <div className="flex justify-between items-start border-b border-black pb-3">
              <div>
                <h1 className="text-lg font-black uppercase tracking-wide">{activeCompany?.name}</h1>
                <p className="text-[11px] text-gray-700 max-w-md">{activeCompany?.address}</p>
                <div className="text-[11px] font-mono mt-1 space-x-2">
                  <span>GSTIN: <strong>{activeCompany?.gstin}</strong></span>
                  <span>State: <strong>{activeCompany?.state} ({activeCompany?.stateCode})</strong></span>
                  <span>PAN: <strong>{activeCompany?.panNumber}</strong></span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-sm font-black uppercase tracking-wider border-2 border-black px-3 py-1 inline-block bg-gray-100">
                  TAX INVOICE
                </div>
                <div className="text-[10px] text-gray-600 mt-1 uppercase">Original for Recipient</div>
              </div>
            </div>

            {/* Bill details & Buyer details grid */}
            <div className="grid grid-cols-2 divide-x divide-black border-b border-black pb-3 pt-1">
              <div className="pr-3 space-y-1">
                <div className="text-[11px] font-bold uppercase text-gray-700">Buyer / Billed To:</div>
                <div className="text-sm font-bold">{vch.partyName || 'Cash Sale / Counter Customer'}</div>
                <div className="text-[11px] text-gray-700">State: {vch.partyState || activeCompany?.state} ({vch.partyStateCode || activeCompany?.stateCode})</div>
                <div className="text-[11px] font-mono">GSTIN: {vch.partyGstin || 'Unregistered'}</div>
              </div>

              <div className="pl-3 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-gray-600">Invoice No:</span>
                  <strong>{vch.voucherNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Invoice Date:</span>
                  <strong>{formatDateToDisplay(vch.date)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Ref / PO No:</span>
                  <span>{vch.referenceNo || 'None'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Place of Supply:</span>
                  <span>{vch.partyState || activeCompany?.state}</span>
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-black overflow-hidden">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-gray-100 border-b border-black text-center font-bold">
                    <th className="py-1.5 px-2 border-r border-black w-8">#</th>
                    <th className="py-1.5 px-3 border-r border-black text-left">Description of Goods</th>
                    <th className="py-1.5 px-2 border-r border-black">HSN</th>
                    <th className="py-1.5 px-2 border-r border-black">Qty</th>
                    <th className="py-1.5 px-2 border-r border-black">Rate (₹)</th>
                    <th className="py-1.5 px-2 border-r border-black">Amount (₹)</th>
                    <th className="py-1.5 px-2 border-r border-black">Tax Rate</th>
                    <th className="py-1.5 px-2">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/50">
                  {vch.stockEntries && vch.stockEntries.length > 0 ? (
                    vch.stockEntries.map((se, i) => (
                      <tr key={i} className="text-center">
                        <td className="py-1 px-2 border-r border-black font-mono">{i + 1}</td>
                        <td className="py-1 px-3 border-r border-black text-left font-semibold">{se.itemName}</td>
                        <td className="py-1 px-2 border-r border-black font-mono">{se.hsnCode}</td>
                        <td className="py-1 px-2 border-r border-black font-mono">{se.qty} {se.unitSymbol}</td>
                        <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(se.ratePaise, false)}</td>
                        <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(se.amountPaise, false)}</td>
                        <td className="py-1 px-2 border-r border-black font-mono">{se.gstRatePercent}%</td>
                        <td className="py-1 px-2 font-mono font-bold text-right">{formatPaise(se.totalPaise, false)}</td>
                      </tr>
                    ))
                  ) : (
                    vch.entries.filter(e => e.type === 'Cr').map((ent, i) => (
                      <tr key={i} className="text-center">
                        <td className="py-1 px-2 border-r border-black font-mono">{i + 1}</td>
                        <td className="py-1 px-3 border-r border-black text-left font-semibold">{ent.ledgerName}</td>
                        <td className="py-1 px-2 border-r border-black font-mono">9983</td>
                        <td className="py-1 px-2 border-r border-black font-mono">1</td>
                        <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(ent.amountPaise, false)}</td>
                        <td className="py-1 px-2 border-r border-black font-mono text-right">{formatPaise(ent.amountPaise, false)}</td>
                        <td className="py-1 px-2 border-r border-black font-mono">18%</td>
                        <td className="py-1 px-2 font-mono font-bold text-right">{formatPaise(ent.amountPaise, false)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-black font-bold bg-gray-50">
                    <td colSpan={5} className="py-1.5 px-3 text-right uppercase border-r border-black">Subtotal:</td>
                    <td className="py-1.5 px-2 text-right font-mono border-r border-black">{formatPaise(vch.subtotalPaise, false)}</td>
                    <td className="py-1.5 px-2 text-center border-r border-black">Tax</td>
                    <td className="py-1.5 px-2 text-right font-mono">{formatPaise(vch.cgstTotalPaise + vch.sgstTotalPaise + vch.igstTotalPaise, false)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Tax breakdown & Grand Total */}
            <div className="grid grid-cols-2 divide-x divide-black border border-black p-3 text-[11px]">
              <div>
                <div className="font-bold uppercase text-gray-700 mb-1">Invoice Total in Words:</div>
                <div className="font-semibold italic text-black">{numberToIndianWords(vch.totalAmountPaise)}</div>

                <div className="mt-3 pt-2 border-t border-gray-300">
                  <div className="font-bold uppercase text-gray-700">Bank Details for NEFT / RTGS:</div>
                  <div className="font-mono text-[10px]">
                    <div>Bank: <strong>{activeCompany?.bankName || 'HDFC Bank Ltd'}</strong></div>
                    <div>A/C No: <strong>{activeCompany?.bankAccountNumber || '50200012345678'}</strong></div>
                    <div>IFSC: <strong>{activeCompany?.bankIfsc || 'HDFC0000128'}</strong></div>
                  </div>
                </div>
              </div>

              <div className="pl-3 space-y-1 font-mono">
                <div className="flex justify-between">
                  <span>Taxable Amount:</span>
                  <span>{formatPaise(vch.subtotalPaise)}</span>
                </div>
                {vch.isInterState ? (
                  <div className="flex justify-between">
                    <span>Integrated Tax (IGST):</span>
                    <span>{formatPaise(vch.igstTotalPaise)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span>Central Tax (CGST):</span>
                      <span>{formatPaise(vch.cgstTotalPaise)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>State Tax (SGST):</span>
                      <span>{formatPaise(vch.sgstTotalPaise)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between pt-1 border-t-2 border-black text-sm font-bold">
                  <span>Total Amount (INR):</span>
                  <span>{formatPaise(vch.totalAmountPaise)}</span>
                </div>
              </div>
            </div>

            {/* Signature Footer */}
            <div className="flex justify-between items-end pt-6 text-[10px]">
              <div>
                <p><strong>Declaration:</strong> We declare that this invoice shows the actual price of the goods</p>
                <p>described and that all particulars are true and correct.</p>
              </div>

              <div className="text-center font-bold">
                <div>For {activeCompany?.name}</div>
                <div className="h-12"></div>
                <div className="border-t border-black pt-1">Authorised Signatory</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
