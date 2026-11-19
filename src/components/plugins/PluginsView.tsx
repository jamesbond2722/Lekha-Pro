import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Sliders, 
  Printer, 
  Share2, 
  Scale, 
  Truck, 
  Coins, 
  History, 
  ArrowLeft, 
  Check, 
  Sparkles,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';

export const PluginsView: React.FC = () => {
  const { 
    pluginSettings, 
    updatePluginSettings, 
    auditLogs, 
    activeCompany, 
    setActiveView 
  } = useApp();

  const handleToggle = (key: keyof typeof pluginSettings) => {
    updatePluginSettings({ [key]: !pluginSettings[key] });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 bg-[#0A192F] text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#1E3A5F] gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-[#132A44] hover:bg-[#1C3E60] text-slate-300"
            title="Back to Dashboard (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#F7B500]" />
              <span>F11: Features & Modular Add-ons</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Configure accounting capabilities, invoice print formats, and business workflow modules
            </p>
          </div>
        </div>
      </div>

      {/* Plugin Toggle Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Thermal POS Receipt */}
        <div className={`p-4 rounded-lg border transition ${
          pluginSettings.thermalReceipt
            ? 'bg-[#102742] border-[#F7B500]/60 shadow-md'
            : 'bg-[#0E1F33] border-[#203D5E] opacity-75'
        }`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded bg-amber-950 text-amber-400 border border-amber-800">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Thermal POS Receipts</h3>
                <span className="text-[10px] font-mono text-slate-400">Retail / Point of Sale</span>
              </div>
            </div>
            <button
              onClick={() => handleToggle('thermalReceipt')}
              className={`p-1 text-2xl transition ${pluginSettings.thermalReceipt ? 'text-amber-400' : 'text-slate-500'}`}
            >
              {pluginSettings.thermalReceipt ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
          </div>

          <p className="text-xs text-slate-300 mt-2">
            Generates compact thermal paper receipts (58mm or 80mm) with itemized GST, shop address, and QR code.
          </p>

          {pluginSettings.thermalReceipt && (
            <div className="mt-3 pt-2 border-t border-[#1C3958] flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Paper Width:</span>
              <div className="flex space-x-1">
                {(['58mm', '80mm'] as const).map(w => (
                  <button
                    key={w}
                    onClick={() => updatePluginSettings({ thermalPaperWidth: w })}
                    className={`px-2 py-0.5 rounded text-xs ${
                      pluginSettings.thermalPaperWidth === w
                        ? 'bg-[#F7B500] text-slate-950 font-bold'
                        : 'bg-[#132A44] text-slate-300'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. WhatsApp Invoice Share */}
        <div className={`p-4 rounded-lg border transition ${
          pluginSettings.whatsappShare
            ? 'bg-[#102742] border-emerald-500/60 shadow-md'
            : 'bg-[#0E1F33] border-[#203D5E] opacity-75'
        }`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                <Share2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">WhatsApp Invoice Share</h3>
                <span className="text-[10px] font-mono text-slate-400">Client Communication</span>
              </div>
            </div>
            <button
              onClick={() => handleToggle('whatsappShare')}
              className={`p-1 text-2xl transition ${pluginSettings.whatsappShare ? 'text-emerald-400' : 'text-slate-500'}`}
            >
              {pluginSettings.whatsappShare ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
          </div>

          <p className="text-xs text-slate-300 mt-2">
            Instantly generates WhatsApp click-to-chat links pre-filled with formatted invoice details, amounts, and payment UPI/bank info.
          </p>
        </div>

        {/* 3. Custom Weight & Dimension Billing Columns */}
        <div className={`p-4 rounded-lg border transition ${
          pluginSettings.customWeightDimensions
            ? 'bg-[#102742] border-sky-500/60 shadow-md'
            : 'bg-[#0E1F33] border-[#203D5E] opacity-75'
        }`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded bg-sky-950 text-sky-400 border border-sky-800">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Weight & Dimension Columns</h3>
                <span className="text-[10px] font-mono text-slate-400">Logistics & Manufacturing</span>
              </div>
            </div>
            <button
              onClick={() => handleToggle('customWeightDimensions')}
              className={`p-1 text-2xl transition ${pluginSettings.customWeightDimensions ? 'text-sky-400' : 'text-slate-500'}`}
            >
              {pluginSettings.customWeightDimensions ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
          </div>

          <p className="text-xs text-slate-300 mt-2">
            Enables Gross/Net Weight (Kg), dimensions, and packing units on invoice line items for steel, grains, or freight shipments.
          </p>
        </div>

        {/* 4. E-Way Bill & E-Invoice Fields */}
        <div className={`p-4 rounded-lg border transition ${
          pluginSettings.eWayBillFields
            ? 'bg-[#102742] border-purple-500/60 shadow-md'
            : 'bg-[#0E1F33] border-[#203D5E] opacity-75'
        }`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded bg-purple-950 text-purple-400 border border-purple-800">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">E-Way Bill & Transporter</h3>
                <span className="text-[10px] font-mono text-slate-400">Interstate Supply &gt; 50k</span>
              </div>
            </div>
            <button
              onClick={() => handleToggle('eWayBillFields')}
              className={`p-1 text-2xl transition ${pluginSettings.eWayBillFields ? 'text-purple-400' : 'text-slate-500'}`}
            >
              {pluginSettings.eWayBillFields ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
          </div>

          <p className="text-xs text-slate-300 mt-2">
            Captures Transporter ID, Vehicle Number, Distance in Km, and E-Way Bill Number on Sales vouchers.
          </p>
        </div>

        {/* 5. Audit Trail & Edit Logs */}
        <div className={`p-4 rounded-lg border transition ${
          pluginSettings.auditTrail
            ? 'bg-[#102742] border-amber-500/60 shadow-md'
            : 'bg-[#0E1F33] border-[#203D5E] opacity-75'
        }`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded bg-amber-950 text-amber-400 border border-amber-800">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">MCA Audit Trail (Edit Log)</h3>
                <span className="text-[10px] font-mono text-slate-400">Statutory Compliance</span>
              </div>
            </div>
            <button
              onClick={() => handleToggle('auditTrail')}
              className={`p-1 text-2xl transition ${pluginSettings.auditTrail ? 'text-amber-400' : 'text-slate-500'}`}
            >
              {pluginSettings.auditTrail ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
          </div>

          <p className="text-xs text-slate-300 mt-2">
            Records an immutable log of every created, updated, or deleted voucher in compliance with Indian MCA accounting rules.
          </p>
        </div>
      </div>

      {/* Audit Trail Log Viewer */}
      {pluginSettings.auditTrail && (
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#1C3756]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 font-mono flex items-center gap-2">
              <History className="w-4 h-4 text-amber-400" />
              <span>Immutable Audit Trail & Activity Log ({auditLogs.length} Events)</span>
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">100% Offline Local Log</span>
          </div>

          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#23456C] text-[10px] font-mono text-slate-400 uppercase">
                  <th className="py-1.5 px-2">Timestamp</th>
                  <th className="py-1.5 px-2">Action</th>
                  <th className="py-1.5 px-2">Entity</th>
                  <th className="py-1.5 px-2">Subject</th>
                  <th className="py-1.5 px-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#17304D] font-mono text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#142C48]">
                    <td className="py-1.5 px-2 text-slate-400 whitespace-nowrap">
                      {log.timestamp.replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                        log.action === 'CREATE' ? 'bg-emerald-950 text-emerald-300' :
                        log.action === 'UPDATE' ? 'bg-sky-950 text-sky-300' :
                        log.action === 'DELETE' ? 'bg-rose-950 text-rose-300' :
                        'bg-amber-950 text-amber-300'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-slate-300 whitespace-nowrap">
                      {log.entityType}
                    </td>
                    <td className="py-1.5 px-2 font-semibold text-white whitespace-nowrap">
                      {log.entityName}
                    </td>
                    <td className="py-1.5 px-2 text-slate-400 truncate max-w-[300px]">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
