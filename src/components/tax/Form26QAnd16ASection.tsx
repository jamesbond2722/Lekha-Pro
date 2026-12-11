import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, FileSpreadsheet, Info, Settings } from 'lucide-react';
import { taxService } from '../../services/taxService';
import { getLekhaDb } from '../../services/storage';
import { formatPaise } from '../../utils/formatters';
import type { AccountGroup, Ledger } from '../../types';
import type { Form26QRow } from '../../../electron/engine/tax/tdsChallanAndReturnsEngine';
import { useTranslation } from '../../i18n/LanguageContext';
import { useApp } from '../../context/AppContext';
import { Form16ACertificateCard, formatPanHuman } from './Form16ACertificateCard';
import { TcsAnd27EQSection } from './TcsAnd27EQSection';

interface Props {
  ledgers: Ledger[];
  groups?: AccountGroup[];
  companyName: string;
  fyLabel: string;
  defaultDate?: string;
  onError: (msg: string) => void;
  onGoToTdsTab?: () => void;
  onOpenSettingsTax?: () => void;
}

export const Form26QAnd16ASection: React.FC<Props> = ({
  ledgers,
  groups = [],
  companyName,
  fyLabel,
  defaultDate = new Date().toISOString().slice(0, 10),
  onError,
  onGoToTdsTab,
  onOpenSettingsTax
}) => {
  const { tr, tm } = useTranslation();
  const [returnMode, setReturnMode] = useState<'tds26q' | 'tcs27eq'>('tds26q');
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ALL'>('Q1');
  const { pluginSettings, updatePluginSettings } = useApp();
  const [tan, setTan] = useState(() => (pluginSettings?.tanNumber || '').toUpperCase());
  const [rows, setRows] = useState<Form26QRow[]>([]);
  const [totalAmountPaise, setTotalAmountPaise] = useState(0);
  const [totalTdsPaise, setTotalTdsPaise] = useState(0);

  useEffect(() => {
    if (pluginSettings?.tanNumber) {
      setTan(pluginSettings.tanNumber.toUpperCase());
      return;
    }
    const db = getLekhaDb();
    if (typeof db?.getAppSettings === 'function') {
      db.getAppSettings()
        .then((res: any) => {
          const savedTan = res?.data?.company_tan || '';
          if (savedTan) setTan(String(savedTan).toUpperCase());
        })
        .catch(() => {});
    }
  }, [pluginSettings?.tanNumber]);

  useEffect(() => {
    taxService
      .getForm26Q(quarter, fyLabel)
      .then((res) => {
        setRows(res?.rows || []);
        setTotalAmountPaise(res?.totalAmountPaise || 0);
        setTotalTdsPaise(res?.totalTdsPaise || 0);
      })
      .catch(() => {});
  }, [quarter, fyLabel]);

  const handleTanChange = (nextVal: string) => {
    const clean = nextVal.toUpperCase();
    setTan(clean);
    void updatePluginSettings({ tanNumber: clean || undefined });
  };

  const handleExport26Q = async () => {
    try {
      const json = await taxService.exportForm26Q({
        quarter,
        tan: tan.trim() || 'TANNOTSET',
        deductorName: companyName || 'Deductor',
        fy: fyLabel
      });
      await saveTextFileWithPicker({
        suggestedFileName: `Form26Q_${quarter}_${fyLabel}.json`,
        content: json,
        category: 'tds_returns',
        mimeType: 'application/json',
        title: 'Save Form 26Q JSON',
        filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
      });
    } catch (err: any) {
      onError(err?.message || 'Could not export Form 26Q.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Sub-switch between TDS Returns (26Q/16A) & TCS (27EQ) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex bg-surface border border-line rounded-lg p-0.5 gap-1">
          <button
            type="button"
            onClick={() => setReturnMode('tds26q')}
            className={`px-3 py-1 rounded-md font-semibold transition ${
              returnMode === 'tds26q' ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
            }`}
          >
            {tr('TDS Return (Form 26Q) & Vendor 16A')}
          </button>
          <button
            type="button"
            onClick={() => setReturnMode('tcs27eq')}
            className={`px-3 py-1 rounded-md font-semibold transition ${
              returnMode === 'tcs27eq' ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
            }`}
          >
            {tr('TCS on Sales & Form 27EQ')}
          </button>
        </div>

        {onOpenSettingsTax && (
          <button
            type="button"
            onClick={onOpenSettingsTax}
            className="text-[11px] text-accent hover:underline inline-flex items-center gap-1"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{tr('Add Company TAN in Settings')}</span>
          </button>
        )}
      </div>

      {returnMode === 'tcs27eq' ? (
        <TcsAnd27EQSection ledgers={ledgers} defaultDate={defaultDate} onError={onError} />
      ) : (
        <>
          {/* Form 26Q Quarterly Statement */}
          <div className="bg-surface border border-line rounded-xl p-4 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-accent shrink-0" />
                  <h3 className="font-bold text-fg text-sm">{tr('Quarterly TDS Return (Form 26Q)')}</h3>
                </div>
                <p className="text-[11px] text-fg-muted mt-0.5">
                  {tr('Creates the official JSON return file to upload on the Income Tax / TRACES portal')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Form 26Q Quarter"
                  value={quarter}
                  onChange={(e) => setQuarter(e.target.value as any)}
                  className="bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg font-medium"
                >
                  <option value="Q1">Q1 (Apr–Jun)</option>
                  <option value="Q2">Q2 (Jul–Sep)</option>
                  <option value="Q3">Q3 (Oct–Dec)</option>
                  <option value="Q4">Q4 (Jan–Mar)</option>
                  <option value="ALL">All Quarters</option>
                </select>
                <div className="flex items-center gap-1.5 bg-app border border-line rounded-lg px-2.5 py-1">
                  <span className="text-[11px] text-fg-muted font-medium">{tr('Company TAN:')}</span>
                  <input
                    type="text"
                    aria-label="Deductor TAN"
                    maxLength={10}
                    value={tan}
                    onChange={(e) => handleTanChange(e.target.value)}
                    placeholder={tr('Add Company TAN')}
                    className="bg-transparent text-fg font-mono w-32 focus:outline-none placeholder:text-fg-muted/70"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleExport26Q()}
                  title={tr('Creates the official JSON return file to upload on the Income Tax / TRACES portal')}
                  className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tr('Export Form 26Q JSON')}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-line rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead className="bg-app border-b border-line font-mono text-fg-muted">
                  <tr>
                    <th className="p-2">{tr('Deductee')}</th>
                    <th className="p-2">PAN</th>
                    <th className="p-2">{tr('Section')}</th>
                    <th className="p-2">{tr('Date')}</th>
                    <th className="p-2 text-right">{tr('Amount Paid')}</th>
                    <th className="p-2 text-right">{tr('Rate')}</th>
                    <th className="p-2 text-right">TDS</th>
                    <th className="p-2">{tr('Challan # / BSR')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-5 text-center text-fg-muted">
                        <div className="max-w-lg mx-auto space-y-2">
                          <div className="flex items-center justify-center gap-1.5 text-fg font-medium">
                            <Info className="w-4 h-4 text-accent" />
                            <span>{tr(`No TDS deductions found for ${quarter} yet.`)}</span>
                          </div>
                          <p className="text-[11px] text-fg-muted">
                            {tr('How it fills automatically: Turn on "% TDS Deduction" in any Purchase, Payment, or Journal voucher, then record Bank Challan 281 in Monthly TDS & Challans.')}
                          </p>
                          {onGoToTdsTab && (
                            <button
                              type="button"
                              onClick={onGoToTdsTab}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-surface-subtle border border-line text-accent font-semibold hover:border-accent transition"
                            >
                              <span>{tr('Go to Monthly TDS & Challans')}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, i) => (
                      <tr key={i}>
                        <td className="p-2 font-semibold">{tm(r.deducteeName)}</td>
                        <td className="p-2 font-mono">{formatPanHuman(r.deducteePan, tr)}</td>
                        <td className="p-2 font-mono text-accent">{r.sectionCode}</td>
                        <td className="p-2 font-mono">{r.paymentDate}</td>
                        <td className="p-2 text-right font-num">{formatPaise(r.amountPaidPaise)}</td>
                        <td className="p-2 text-right font-mono">{(r.rateBp / 100).toFixed(2)}%</td>
                        <td className="p-2 text-right font-num font-bold text-accent">{formatPaise(r.tdsDeductedPaise)}</td>
                        <td className="p-2 font-mono">{r.challanNo ? `${r.challanNo} (${r.challanBsrCode})` : tr('Challan Pending')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot className="bg-app border-t border-line font-mono font-bold">
                    <tr>
                      <td colSpan={4} className="p-2">{tr('Total')} ({rows.length})</td>
                      <td className="p-2 text-right">{formatPaise(totalAmountPaise)}</td>
                      <td />
                      <td className="p-2 text-right text-accent">{formatPaise(totalTdsPaise)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <Form16ACertificateCard
            ledgers={ledgers}
            groups={groups}
            rows={rows}
            quarter={quarter}
            companyName={companyName}
            tan={tan}
            onError={onError}
            onOpenSettingsTax={onOpenSettingsTax}
          />
        </>
      )}
    </div>
  );
};
