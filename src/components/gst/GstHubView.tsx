import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Gstr1TableSection, Gstr1Data } from './Gstr1TableSection';
import { Gstr3bTableSection, Gstr3bData } from './Gstr3bTableSection';
import { GstHealthCheckSection, GstIssue } from './GstHealthCheckSection';
import { FileCheck, ShieldAlert, Sparkles, Sliders } from 'lucide-react';

export const GstHubView: React.FC = () => {
  const { vouchers, activeCompany } = useApp();
  const [activeTab, setActiveTab] = useState<'gstr1' | 'gstr3b' | 'diagnostics'>('gstr1');

  // Compute GSTR-1 Data
  const gstr1Data: Gstr1Data = useMemo(() => {
    const b2bInvoices: Gstr1Data['b2bInvoices'] = [];
    let b2csTaxable = 0;
    let b2csTax = 0;
    const hsnMap: Record<string, { desc: string; qtyMilli: number; taxablePaise: number; taxPaise: number }> = {};

    vouchers.forEach((v) => {
      if (v.voucherType === 'Sales') {
        const taxable = v.subtotalPaise || 0;
        const cgst = v.cgstTotalPaise || 0;
        const sgst = v.sgstTotalPaise || 0;
        const igst = v.igstTotalPaise || 0;
        const total = v.totalAmountPaise || 0;

        if (v.partyGstin && v.partyGstin.trim().length === 15) {
          b2bInvoices.push({
            gstin: v.partyGstin,
            tradeName: v.partyName || 'Registered Customer',
            invoiceNo: v.voucherNumber,
            date: v.date,
            taxablePaise: taxable,
            cgstPaise: cgst,
            sgstPaise: sgst,
            igstPaise: igst,
            totalPaise: total
          });
        } else {
          b2csTaxable += taxable;
          b2csTax += (cgst + sgst + igst);
        }

        // HSN items
        (v.stockEntries || []).forEach((item) => {
          const code = item.hsnCode || '9999';
          if (!hsnMap[code]) {
            hsnMap[code] = { desc: item.itemName, qtyMilli: 0, taxablePaise: 0, taxPaise: 0 };
          }
          const itemTaxable = item.amountPaise || 0;
          const itemTax = Math.round((itemTaxable * (item.gstRatePercent || 18)) / 100);
          hsnMap[code].qtyMilli += (item.qtyMilli || item.qty * 1000);
          hsnMap[code].taxablePaise += itemTaxable;
          hsnMap[code].taxPaise += itemTax;
        });
      }
    });

    const hsnSummary = Object.entries(hsnMap).map(([hsn, d]) => ({
      hsn,
      description: d.desc,
      uqc: 'NOS',
      qtyMilli: d.qtyMilli,
      taxablePaise: d.taxablePaise,
      taxPaise: d.taxPaise
    }));

    return {
      b2bInvoices,
      b2csTotalTaxablePaise: b2csTaxable,
      b2csTotalTaxPaise: b2csTax,
      hsnSummary
    };
  }, [vouchers]);

  // Compute GSTR-3B Data
  const gstr3bData: Gstr3bData = useMemo(() => {
    let outTaxable = 0, outCgst = 0, outSgst = 0, outIgst = 0;
    let inCgst = 0, inSgst = 0, inIgst = 0;

    vouchers.forEach((v) => {
      if (v.voucherType === 'Sales') {
        outTaxable += (v.subtotalPaise || 0);
        outCgst += (v.cgstTotalPaise || 0);
        outSgst += (v.sgstTotalPaise || 0);
        outIgst += (v.igstTotalPaise || 0);
      } else if (v.voucherType === 'Purchase') {
        inCgst += (v.cgstTotalPaise || 0);
        inSgst += (v.sgstTotalPaise || 0);
        inIgst += (v.igstTotalPaise || 0);
      }
    });

    return {
      outwardTaxablePaise: outTaxable,
      outwardCgstPaise: outCgst,
      outwardSgstPaise: outSgst,
      outwardIgstPaise: outIgst,
      itcAvailableCgstPaise: inCgst,
      itcAvailableSgstPaise: inSgst,
      itcAvailableIgstPaise: inIgst
    };
  }, [vouchers]);

  // Export JSON handlers
  const handleExportGstr1Json = () => {
    const payload = {
      gstin: activeCompany?.gstin || '27AAAAA0000A1Z5',
      fp: '042026',
      gt: 0,
      cur_gt: 0,
      b2b: gstr1Data.b2bInvoices.map((inv) => ({
        ctin: inv.gstin,
        inv: [{ inum: inv.invoiceNo, idt: inv.date, val: inv.totalPaise / 100, pos: '27', rchrg: 'N' }]
      })),
      b2cs: [{ sply_ty: 'INTRA', txval: gstr1Data.b2csTotalTaxablePaise / 100, iamt: 0 }]
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GSTR1_${activeCompany?.gstin || 'LekhaPro'}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportGstr3bJson = () => {
    const payload = {
      gstin: activeCompany?.gstin || '27AAAAA0000A1Z5',
      ret_period: '042026',
      sup_details: {
        osup_det: {
          txval: gstr3bData.outwardTaxablePaise / 100,
          iamt: gstr3bData.outwardIgstPaise / 100,
          camt: gstr3bData.outwardCgstPaise / 100,
          samt: gstr3bData.outwardSgstPaise / 100
        }
      },
      itc_elg: {
        itc_avl: [{
          ty: 'OTH',
          iamt: gstr3bData.itcAvailableIgstPaise / 100,
          camt: gstr3bData.itcAvailableCgstPaise / 100,
          samt: gstr3bData.itcAvailableSgstPaise / 100
        }]
      }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GSTR3B_${activeCompany?.gstin || 'LekhaPro'}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col bg-[#0A192F] text-slate-100 overflow-y-auto p-4 space-y-4">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102A45] p-3.5 rounded border border-[#234E70]">
        <div className="flex items-center space-x-3">
          <FileCheck className="w-6 h-6 text-amber-400" />
          <div>
            <h1 className="text-base font-bold text-white font-mono uppercase tracking-wider">
              GST Return Filing Hub & Audit Center
            </h1>
            <p className="text-xs text-slate-400">
              Generate GSTR-1, GSTR-3B and e-Invoice/E-way JSON per GSTN Portal Rules
            </p>
          </div>
        </div>

        {/* GSTIN badge */}
        <div className="text-xs font-mono bg-[#0B1E32] px-3 py-1.5 rounded border border-[#2A5580] text-slate-300">
          GSTIN: <span className="text-amber-300 font-bold">{activeCompany?.gstin || '27AAAAA0000A1Z5'}</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex space-x-2 border-b border-[#234E70] pb-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('gstr1')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition ${
            activeTab === 'gstr1' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          GSTR-1 Outward Supplies ({gstr1Data.b2bInvoices.length} B2B)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('gstr3b')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition ${
            activeTab === 'gstr3b' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          GSTR-3B Monthly Return
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('diagnostics')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition ${
            activeTab === 'diagnostics' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          2B Reconciliation & Health Checks
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'gstr1' && <Gstr1TableSection data={gstr1Data} onExportJson={handleExportGstr1Json} />}
      {activeTab === 'gstr3b' && <Gstr3bTableSection data={gstr3bData} onExportJson={handleExportGstr3bJson} />}
      {activeTab === 'diagnostics' && (
        <GstHealthCheckSection
          issues={[]}
          reconciliationStatus={{
            matchedCount: vouchers.filter((v) => v.voucherType === 'Purchase').length,
            unmatchedCount: 0,
            differencePaise: 0
          }}
        />
      )}
    </div>
  );
};
