import React from 'react';
import { formatPaise } from '../../utils/formatters';

export interface Gstr1Data {
  b2bInvoices: Array<{
    gstin: string;
    tradeName: string;
    invoiceNo: string;
    date: string;
    invType?: string;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }>;
  b2clInvoices: Array<{
    pos: string;
    partyName: string;
    invoiceNo: string;
    date: string;
    taxablePaise: number;
    igstPaise: number;
    totalPaise: number;
  }>;
  exportInvoices: Array<{
    expType: string;
    partyName: string;
    invoiceNo: string;
    date: string;
    taxablePaise: number;
    igstPaise: number;
    totalPaise: number;
  }>;
  cdnrNotes: Array<{
    gstin: string;
    partyName: string;
    noteNo: string;
    date: string;
    noteType: 'C' | 'D';
    taxablePaise: number;
    taxPaise: number;
    totalPaise: number;
  }>;
  cdnurNotes: Array<{
    partyName: string;
    noteNo: string;
    date: string;
    noteType: 'C' | 'D';
    taxablePaise: number;
    taxPaise: number;
    totalPaise: number;
  }>;
  nilSummary: {
    nilPaise: number;
    exemptPaise: number;
    nonGstPaise: number;
  };
  b2csTotalTaxablePaise: number;
  b2csTotalTaxPaise: number;
  hsnSummary: Array<{
    hsn: string;
    description: string;
    uqc: string;
    qtyMilli: number;
    taxablePaise: number;
    taxPaise: number;
  }>;
  docSummary: Array<{
    docNum: number;
    docType: string;
    from: string;
    to: string;
    totalCount: number;
    cancelledCount: number;
    netIssuedCount: number;
  }>;
}

export const Gstr1ExtraTables: React.FC<{ data: Gstr1Data }> = ({ data }) => {
  const allNotes = [
    ...data.cdnrNotes.map((n) => ({ ...n, regLabel: n.gstin })),
    ...data.cdnurNotes.map((n) => ({ ...n, regLabel: 'Unregistered (CDNUR)' }))
  ];

  return (
    <div className="space-y-4">
      {/* Table 9B: Credit / Debit Notes (CDNR & CDNUR) */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <div className="px-4 py-2 border-b border-line flex justify-between items-center text-xs">
          <span className="font-bold text-fg font-mono">
            Table 9B: Credit &amp; Debit Notes — CDNR ({data.cdnrNotes.length}) / CDNUR ({data.cdnurNotes.length})
          </span>
        </div>
        <div className="overflow-x-auto max-h-48 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Recipient / Type</th>
                <th className="p-2">Party</th>
                <th className="p-2">Note #</th>
                <th className="p-2">Kind</th>
                <th className="p-2">Date</th>
                <th className="p-2 text-right">Taxable</th>
                <th className="p-2 text-right">Tax</th>
                <th className="p-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {allNotes.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-3 text-center text-fg-muted">No Credit Notes or Debit Notes in this period.</td>
                </tr>
              ) : (
                allNotes.map((n, i) => (
                  <tr key={i} className="hover:bg-app/50">
                    <td className="p-2 font-mono text-accent">{n.regLabel}</td>
                    <td className="p-2 font-semibold">{n.partyName}</td>
                    <td className="p-2 font-mono">{n.noteNo}</td>
                    <td className="p-2 font-mono font-bold">{n.noteType === 'C' ? 'Credit Note' : 'Debit Note'}</td>
                    <td className="p-2 font-mono">{n.date}</td>
                    <td className="p-2 text-right font-num">{formatPaise(n.taxablePaise)}</td>
                    <td className="p-2 text-right font-num text-success">{formatPaise(n.taxPaise)}</td>
                    <td className="p-2 text-right font-num font-bold">{formatPaise(n.totalPaise)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tables 5 (B2CL), 6A (Exports), and 8 (Nil / Exempt / Non-GST) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="bg-surface border border-line rounded p-3 space-y-2">
          <div className="font-bold text-fg font-mono border-b border-line pb-1">
            Table 5: B2C Large (&gt; ₹2.5L Interstate) ({data.b2clInvoices.length})
          </div>
          {data.b2clInvoices.length === 0 ? (
            <div className="text-fg-muted py-2">No large interstate unregistered invoices.</div>
          ) : (
            data.b2clInvoices.map((inv, idx) => (
              <div key={idx} className="flex justify-between border-b border-line/60 py-1">
                <span className="font-mono text-accent">{inv.invoiceNo} (POS {inv.pos})</span>
                <span className="font-num font-bold">{formatPaise(inv.totalPaise)}</span>
              </div>
            ))
          )}
        </div>

        <div className="bg-surface border border-line rounded p-3 space-y-2">
          <div className="font-bold text-fg font-mono border-b border-line pb-1">
            Table 6A: Exports / Zero-Rated ({data.exportInvoices.length})
          </div>
          {data.exportInvoices.length === 0 ? (
            <div className="text-fg-muted py-2">No export invoices in this period.</div>
          ) : (
            data.exportInvoices.map((ex, idx) => (
              <div key={idx} className="flex justify-between border-b border-line/60 py-1">
                <span className="font-mono text-accent">{ex.invoiceNo} ({ex.expType})</span>
                <span className="font-num font-bold">{formatPaise(ex.totalPaise)}</span>
              </div>
            ))
          )}
        </div>

        <div className="bg-surface border border-line rounded p-3 space-y-1.5">
          <div className="font-bold text-fg font-mono border-b border-line pb-1">
            Table 8: Nil / Exempt / Non-GST Supplies
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Nil Rated (0%):</span>
            <span className="font-num font-bold">{formatPaise(data.nilSummary.nilPaise)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Exempted:</span>
            <span className="font-num font-bold">{formatPaise(data.nilSummary.exemptPaise)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Non-GST:</span>
            <span className="font-num font-bold">{formatPaise(data.nilSummary.nonGstPaise)}</span>
          </div>
        </div>
      </div>

      {/* Table 13: Document Issue Summary */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <div className="px-4 py-2 border-b border-line text-xs font-bold text-fg font-mono">
          Table 13: Documents Issued During Period
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2">Document Type</th>
              <th className="p-2">Sr. No. From</th>
              <th className="p-2">Sr. No. To</th>
              <th className="p-2 text-right">Total Number</th>
              <th className="p-2 text-right">Cancelled</th>
              <th className="p-2 text-right text-accent">Net Issued</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.docSummary.length === 0 ? (
              <tr><td colSpan={6} className="p-3 text-center text-fg-muted">No documents issued in this period.</td></tr>
            ) : (
              data.docSummary.map((d, i) => (
                <tr key={i}>
                  <td className="p-2 font-semibold">{d.docType}</td>
                  <td className="p-2 font-mono">{d.from}</td>
                  <td className="p-2 font-mono">{d.to}</td>
                  <td className="p-2 text-right font-num">{d.totalCount}</td>
                  <td className="p-2 text-right font-num text-danger">{d.cancelledCount}</td>
                  <td className="p-2 text-right font-num font-bold text-accent">{d.netIssuedCount}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
