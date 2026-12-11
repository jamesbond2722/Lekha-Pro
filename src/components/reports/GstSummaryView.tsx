import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDateToDisplay, formatPaise, formatQty } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { getLekhaDb } from '../../services/storage';
import { buildVoucherVersionKey } from '../../shared/voucherVersionKey';
import { FileCheck, Download, ArrowLeft, ShieldCheck, ArrowUpRight, ArrowDownLeft, AlertCircle } from 'lucide-react';
import { GstHsnTable } from './GstHsnTable';
import { GstTaxLedgersPeriodPanel } from './GstTaxLedgersPeriodPanel';

interface GstReportState {
  outwardTaxablePaise: number;
  outwardCgstPaise: number;
  outwardSgstPaise: number;
  outwardIgstPaise: number;
  outwardTotalTaxPaise: number;
  outwardInvoiceCount: number;
  inwardTaxablePaise: number;
  inwardCgstPaise: number;
  inwardSgstPaise: number;
  inwardIgstPaise: number;
  inwardTotalTaxPaise: number;
  inwardInvoiceCount: number;
  netCgstLiabilityPaise: number;
  netSgstLiabilityPaise: number;
  netIgstLiabilityPaise: number;
  netTotalLiabilityPaise: number;
  hsnSummary: Array<{
    hsnCode: string;
    description: string;
    qtyMilli: number;
    unitSymbol: string;
    taxablePaise: number;
    gstRatePercent: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }>;
}

const EMPTY_GST: GstReportState = {
  outwardTaxablePaise: 0,
  outwardCgstPaise: 0,
  outwardSgstPaise: 0,
  outwardIgstPaise: 0,
  outwardTotalTaxPaise: 0,
  outwardInvoiceCount: 0,
  inwardTaxablePaise: 0,
  inwardCgstPaise: 0,
  inwardSgstPaise: 0,
  inwardIgstPaise: 0,
  inwardTotalTaxPaise: 0,
  inwardInvoiceCount: 0,
  netCgstLiabilityPaise: 0,
  netSgstLiabilityPaise: 0,
  netIgstLiabilityPaise: 0,
  netTotalLiabilityPaise: 0,
  hsnSummary: []
};

export const GstSummaryView: React.FC = () => {
  const { activeCompany, vouchers, currentDate, periodFrom, periodTo, setActiveView } = useApp();

  const fromDate = periodFrom || activeCompany?.financialYearStart || undefined;
  const toDate = periodTo || currentDate;

  const [gst, setGst] = useState<GstReportState>(EMPTY_GST);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    const db = getLekhaDb();
    if (!db?.reports?.gstSummary) {
      setError('Cannot reach the GST summary database query.');
      return;
    }
    db.reports
      .gstSummary({ fromDate, toDate })
      .then((res: any) => {
        if (!active) return;
        if (res?.success && res.data) {
          setGst(res.data);
        } else {
          setError(res?.error || 'Could not load GST Summary.');
        }
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Could not load GST Summary.');
      });
    return () => {
      active = false;
    };
  }, [fromDate, toDate, buildVoucherVersionKey(vouchers)]);

  const periodText = fromDate
    ? `${formatDateToDisplay(fromDate)} to ${formatDateToDisplay(toDate)}`
    : `As on ${formatDateToDisplay(toDate)}`;

  const handleExportCsv = () => {
    const headers = [
      'HSN / SAC Code', 'Description', 'Quantity', 'Unit',
      'Taxable Value (Rs)', 'GST Rate (%)',
      'CGST (Rs)', 'SGST (Rs)', 'IGST (Rs)', 'Total Value (Rs)'
    ];
    const rows = gst.hsnSummary.map((item) => [
      item.hsnCode,
      item.description,
      formatQty(item.qtyMilli),
      item.unitSymbol,
      (item.taxablePaise / 100).toFixed(2),
      item.gstRatePercent,
      (item.cgstPaise / 100).toFixed(2),
      (item.sgstPaise / 100).toFixed(2),
      (item.igstPaise / 100).toFixed(2),
      (item.totalPaise / 100).toFixed(2)
    ]);
    exportToCsv(`GSTR1_HSN_Summary_${activeCompany?.name}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 bg-app text-fg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-line gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-surface text-fg-muted hover:text-fg"
            title="Back to Home (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-fg flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-accent" />
              <span>GST Compliance Summary (GSTR-1 &amp; GSTR-3B)</span>
            </h1>
            <p className="text-xs text-fg-muted font-mono">
              {activeCompany?.gstin ? <>GSTIN: <span className="text-accent font-bold">{activeCompany.gstin}</span> • </> : null}
              {periodText}
            </p>
          </div>
        </div>

        <button
          onClick={handleExportCsv}
          className="flex items-center space-x-1.5 bg-surface text-fg px-3 py-1.5 rounded text-xs font-medium border border-line hover:border-accent"
        >
          <Download className="w-3.5 h-3.5 text-success" />
          <span>Export HSN CSV for Portal</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-surface border border-danger rounded-lg text-danger text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface border border-success rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <span className="text-xs font-bold uppercase text-success flex items-center gap-1.5 font-mono">
              <ArrowUpRight className="w-4 h-4" />
              <span>1. Outward Supplies (Sales / Tax Liability)</span>
            </span>
            <span className="text-xs bg-app text-success px-2 py-0.5 rounded font-mono">
              {gst.outwardInvoiceCount} Invoices
            </span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Total Taxable Turnover:</span>
              <span className="font-mono font-bold text-fg tabular-nums">{formatPaise(gst.outwardTaxablePaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Central Tax (CGST):</span>
              <span className="font-mono text-success tabular-nums">{formatPaise(gst.outwardCgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">State Tax (SGST):</span>
              <span className="font-mono text-success tabular-nums">{formatPaise(gst.outwardSgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Integrated Tax (IGST):</span>
              <span className="font-mono text-accent tabular-nums">{formatPaise(gst.outwardIgstPaise)}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-bold font-mono text-fg bg-app p-2 rounded">
              <span>Total Output Tax Payable:</span>
              <span className="text-success tabular-nums">{formatPaise(gst.outwardTotalTaxPaise)}</span>
            </div>
          </div>
        </div>

        <div className="bg-surface border border-warning rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <span className="text-xs font-bold uppercase text-warning flex items-center gap-1.5 font-mono">
              <ArrowDownLeft className="w-4 h-4" />
              <span>2. Inward Supplies (Purchases / Input Tax Credit)</span>
            </span>
            <span className="text-xs bg-app text-warning px-2 py-0.5 rounded font-mono">
              {gst.inwardInvoiceCount} Bills
            </span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Total Purchase Value:</span>
              <span className="font-mono font-bold text-fg tabular-nums">{formatPaise(gst.inwardTaxablePaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Eligible ITC - CGST:</span>
              <span className="font-mono text-warning tabular-nums">{formatPaise(gst.inwardCgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Eligible ITC - SGST:</span>
              <span className="font-mono text-warning tabular-nums">{formatPaise(gst.inwardSgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-fg-muted">Eligible ITC - IGST:</span>
              <span className="font-mono text-accent tabular-nums">{formatPaise(gst.inwardIgstPaise)}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-bold font-mono text-fg bg-app p-2 rounded">
              <span>Total Input Tax Credit (ITC):</span>
              <span className="text-warning tabular-nums">{formatPaise(gst.inwardTotalTaxPaise)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface border-2 border-accent rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase text-accent flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-accent" />
            <span>Net GST Liability after ITC Adjustment</span>
          </span>
          <p className="text-xs text-fg-muted mt-1">
            CGST Balance: <span className="font-mono text-fg font-bold">{formatPaise(gst.netCgstLiabilityPaise)}</span> • SGST Balance: <span className="font-mono text-fg font-bold">{formatPaise(gst.netSgstLiabilityPaise)}</span> • IGST Balance: <span className="font-mono text-fg font-bold">{formatPaise(gst.netIgstLiabilityPaise)}</span>
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs font-mono text-fg-muted uppercase">Net Payable / (Credit)</div>
          <div className="text-2xl font-bold font-mono text-accent tabular-nums">
            {formatPaise(gst.netTotalLiabilityPaise)}
          </div>
        </div>
      </div>

      <GstTaxLedgersPeriodPanel fromDate={fromDate || '2026-04-01'} toDate={toDate} />

      <GstHsnTable hsnSummary={gst.hsnSummary} onBack={() => setActiveView('dashboard')} />
    </div>
  );
};
