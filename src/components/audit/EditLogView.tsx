import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  AuditEditLogEntry, 
  fetchRecentEditLogs, 
  verifyAuditChain, 
  VerifyChainResult 
} from '../../services/editLogService';
import { EditLogTable } from './EditLogTable';
import { EditLogDiffModal } from './EditLogDiffModal';
import { 
  ShieldCheck, 
  AlertTriangle, 
  ArrowLeft, 
  Search, 
  RefreshCw, 
  History 
} from 'lucide-react';

export const EditLogView: React.FC = () => {
  const { activeCompany, setActiveView } = useApp();

  const [entries, setEntries] = useState<AuditEditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedEntity, setSelectedEntity] = useState<string>('ALL');
  const [selectedAction, setSelectedAction] = useState<string>('ALL');
  const [selectedEntry, setSelectedEntry] = useState<AuditEditLogEntry | null>(null);

  // Verification state
  const [verification, setVerification] = useState<VerifyChainResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    const filters: any = { limit: 200 };
    if (selectedEntity !== 'ALL') filters.entity_type = selectedEntity;
    if (selectedAction !== 'ALL') filters.action = selectedAction;

    const data = await fetchRecentEditLogs(filters);
    setEntries(data);
    setLoading(false);
  };

  useEffect(() => {
    loadLogs();
  }, [selectedEntity, selectedAction]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    const res = await verifyAuditChain();
    setVerification(res);
    setVerifying(false);
  };

  const filtered = entries.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.entity_type.toLowerCase().includes(q) ||
      item.entity_id.toLowerCase().includes(q) ||
      item.user_id.toLowerCase().includes(q) ||
      (item.reason && item.reason.toLowerCase().includes(q)) ||
      (item.row_hash && item.row_hash.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-[#0A192F] text-slate-100 flex flex-col h-full">
      {/* Top Header */}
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
              <History className="w-5 h-5 text-amber-400" />
              <span>Audit Trail & Edit Log</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • Companies Act 3(1) Compliant • Cryptographic SHA-256 Hash Chain
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {verification && (
            <div
              className={`px-3 py-1 rounded text-xs font-mono font-bold flex items-center space-x-1.5 border ${
                verification.isValid
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                  : 'bg-rose-950 text-rose-300 border-rose-800'
              }`}
            >
              {verification.isValid ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              <span>{verification.isValid ? 'Chain Valid: Untampered' : `Tampered (ID: ${verification.brokenId})`}</span>
            </div>
          )}

          <button
            onClick={handleVerifyChain}
            disabled={verifying}
            className="flex items-center space-x-1.5 bg-[#1B3A5B] hover:bg-[#254F7C] text-emerald-300 px-3 py-1.5 rounded text-xs font-bold border border-[#2C4F76] transition shadow-sm"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{verifying ? 'Verifying...' : 'Verify Chain'}</span>
          </button>

          <button
            onClick={loadLogs}
            className="p-1.5 rounded bg-[#132A44] hover:bg-[#1C3E60] text-slate-300 border border-[#2C4F76]"
            title="Refresh Logs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#10243C] p-2.5 rounded-lg border border-[#23456C]">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 font-mono text-[11px] mr-1">Entity:</span>
          {['ALL', 'voucher', 'ledger', 'stock_item', 'group'].map((ent) => (
            <button
              key={ent}
              onClick={() => setSelectedEntity(ent)}
              className={`px-2 py-1 rounded font-mono font-semibold transition ${
                selectedEntity === ent ? 'bg-[#F7B500] text-slate-950 font-bold' : 'bg-[#0E2034] text-slate-300 hover:text-white'
              }`}
            >
              {ent === 'ALL' ? 'All' : ent}
            </button>
          ))}

          <span className="text-slate-400 font-mono text-[11px] ml-3 mr-1">Action:</span>
          {['ALL', 'CREATE', 'ALTER', 'CANCEL', 'DELETE'].map((act) => (
            <button
              key={act}
              onClick={() => setSelectedAction(act)}
              className={`px-2 py-1 rounded font-mono font-semibold transition ${
                selectedAction === act ? 'bg-[#F7B500] text-slate-950 font-bold' : 'bg-[#0E2034] text-slate-300 hover:text-white'
              }`}
            >
              {act === 'ALL' ? 'All' : act}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search audit trail..."
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm flex-1 flex flex-col">
        <EditLogTable
          entries={filtered}
          onSelect={(entry) => setSelectedEntry(entry)}
          onEsc={() => setActiveView('dashboard')}
        />
      </div>

      {/* Side-by-Side Diff Modal */}
      <EditLogDiffModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
};
