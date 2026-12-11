import React, { useRef, useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { Gstr3bSetOffCard } from './Gstr3bSetOffCard';
import { computeGstSetOffRule88AAnd86B } from '../../../electron/engine/gst/gstSetOffEngine';
import { convertEditedGstr3bExcelToJson, exportGstr3bPortalExcel } from '../../utils/gstPortalExcelConverter';
import { exportGstr3bStructuredExcel } from '../../shared/gstStructuredExcelBuilder';
import { GstExportFormatModal } from './GstExportFormatModal';
import { useApp } from '../../context/AppContext';

export interface Gstr3bData {
  outwardTaxablePaise: number;
  outwardCgstPaise: number;
  outwardSgstPaise: number;
  outwardIgstPaise: number;
  itcAvailableCgstPaise: number;
  itcAvailableSgstPaise: number;
  itcAvailableIgstPaise: number;
}

interface Gstr3bTableSectionProps {
  data: Gstr3bData;
  onExportJson: () => void;
}

export const Gstr3bTableSection: React.FC<Gstr3bTableSectionProps> = ({ data, onExportJson }) => {
  const { activeCompany, currentDate } = useApp();
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelMsg, setExcelMsg] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const gstin = activeCompany?.gstin || '';
  const fp = (currentDate || '').slice(5, 7) + (currentDate || '').slice(0, 4);
  const netCgstPayable = Math.max(0, data.outwardCgstPaise - data.itcAvailableCgstPaise);
  const netSgstPayable = Math.max(0, data.outwardSgstPaise - data.itcAvailableSgstPaise);
  const netIgstPayable = Math.max(0, data.outwardIgstPaise - data.itcAvailableIgstPaise);
  const totalTaxPayableInCash = netCgstPayable + netSgstPayable + netIgstPayable;
  const setOffPreview = computeGstSetOffRule88AAnd86B({
    output: {
      igstPaise: data.outwardIgstPaise,
      cgstPaise: data.outwardCgstPaise,
      sgstPaise: data.outwardSgstPaise,
      cessPaise: 0,
      rcmLiability: { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
    },
    availableItc: {
      igstPaise: data.itcAvailableIgstPaise,
      cgstPaise: data.itcAvailableCgstPaise,
      sgstPaise: data.itcAvailableSgstPaise,
      cessPaise: 0,
    },
    rule86b: {
      taxableOutwardPaise: data.outwardTaxablePaise,
      rule86bCumulativeCashAbove1PctPaise: 0,
      rule31dOutwardTaxPaise: 0,
      rule86bExemptIncomeTax: false,
      rule86bExemptRefund: false,
      rule86bExemptGovtEntity: false,
      rule86bExemptRule31dTrader: false,
    },
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-2 bg-surface p-3 rounded border border-line">
        <div>
          <h3 className="text-sm font-bold text-accent font-mono uppercase">
            GSTR-3B: Monthly Tax Summary Return
          </h3>
          <p className="text-xs text-fg-muted">
            Self-assessed summary of sales, input tax credit (ITC), and net tax payable
          </p>
          {excelMsg && <p className="text-[11px] text-success font-medium mt-1">{excelMsg}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              void convertEditedGstr3bExcelToJson(f, gstin, fp)
                .then((r) => { if (r?.success) setExcelMsg(`Converted Excel to GSTR-3B JSON: ${r.filePath || 'Saved'}`); })
                .catch((err) => setExcelMsg(`Convert failed: ${err?.message || err}`));
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => void exportGstr3bPortalExcel(data, gstin, fp).then((r) => { if (r?.success) setExcelMsg(`Saved Portal Excel: ${r.filePath || 'Saved'}`); })}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-app text-fg font-semibold rounded border border-line text-xs transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-accent" />
            <span>Export Portal Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-app text-fg font-semibold rounded border border-line text-xs transition"
          >
            <Upload className="w-4 h-4 text-accent" />
            <span>Excel &rarr; Portal JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition shadow"
          >
            <Download className="w-4 h-4" />
            <span>Export GSTR-3B (JSON / Excel)</span>
          </button>
        </div>
      </div>

      {/* Table 3.1 Outward Supplies */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <div className="bg-surface px-4 py-2 border-b border-line">
          <span className="text-xs font-bold text-fg font-mono">
            3.1 Details of Outward Supplies and inward supplies liable to reverse charge
          </span>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5 border-r border-line">Nature of Supplies</th>
              <th className="p-2.5 border-r border-line text-right">Total Taxable Value</th>
              <th className="p-2.5 border-r border-line text-right">Integrated Tax (IGST)</th>
              <th className="p-2.5 border-r border-line text-right">Central Tax (CGST)</th>
              <th className="p-2.5 text-right">State/UT Tax (SGST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            <tr className="hover:bg-surface transition">
              <td className="p-2.5 border-r border-line font-semibold">
                (a) Outward taxable supplies (other than zero rated, nil rated and exempted)
              </td>
              <td className="p-2.5 border-r border-line text-right font-num font-bold text-fg">
                {formatPaise(data.outwardTaxablePaise)}
              </td>
              <td className="p-2.5 border-r border-line text-right font-num text-success">
                {formatPaise(data.outwardIgstPaise)}
              </td>
              <td className="p-2.5 border-r border-line text-right font-num text-success">
                {formatPaise(data.outwardCgstPaise)}
              </td>
              <td className="p-2.5 text-right font-num text-success">
                {formatPaise(data.outwardSgstPaise)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Table 4 Eligible ITC */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <div className="bg-surface px-4 py-2 border-b border-line">
          <span className="text-xs font-bold text-fg font-mono">
            4. Eligible ITC (Input Tax Credit Available)
          </span>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5 border-r border-line">Details</th>
              <th className="p-2.5 border-r border-line text-right">Integrated Tax (IGST)</th>
              <th className="p-2.5 border-r border-line text-right">Central Tax (CGST)</th>
              <th className="p-2.5 text-right">State/UT Tax (SGST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            <tr className="hover:bg-surface transition">
              <td className="p-2.5 border-r border-line font-semibold">
                (A)(5) All other ITC (Purchases from Registered Suppliers)
              </td>
              <td className="p-2.5 border-r border-line text-right font-num font-bold text-success">
                {formatPaise(data.itcAvailableIgstPaise)}
              </td>
              <td className="p-2.5 border-r border-line text-right font-num font-bold text-success">
                {formatPaise(data.itcAvailableCgstPaise)}
              </td>
              <td className="p-2.5 text-right font-num font-bold text-success">
                {formatPaise(data.itcAvailableSgstPaise)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <Gstr3bSetOffCard
        result={setOffPreview}
        output={{
          igstPaise: data.outwardIgstPaise,
          cgstPaise: data.outwardCgstPaise,
          sgstPaise: data.outwardSgstPaise,
          cessPaise: 0,
        }}
        formatPaise={formatPaise}
      />

      {/* Net Tax Payable in Cash */}
      <div className="bg-surface border border-accent rounded p-4 shadow flex justify-between items-center">
        <div>
          <div className="text-xs font-mono font-bold text-accent uppercase">
            Net Tax Liability (Payable in Cash through Electronic Cash Ledger)
          </div>
          <div className="text-xs text-fg-muted mt-0.5">
            After automatic set-off of available Input Tax Credit (ITC)
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold font-num text-accent">
            {formatPaise(totalTaxPayableInCash)}
          </div>
          <div className="text-[11px] text-fg-muted font-mono">
            CGST: {formatPaise(netCgstPayable)} • SGST: {formatPaise(netSgstPayable)} • IGST: {formatPaise(netIgstPayable)}
          </div>
        </div>
      </div>
          <GstExportFormatModal
        isOpen={exportModalOpen}
        returnTitle="GSTR-3B"
        onClose={() => setExportModalOpen(false)}
        onChooseJson={onExportJson}
        onChooseExcel={() => void exportGstr3bStructuredExcel(data, { companyName: activeCompany?.name, gstin, periodLabel: fp })}
      />
    </div>
  );
};
