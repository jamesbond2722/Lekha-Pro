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
  Download,
  Search, 
  RefreshCw, 
  History 
} from 'lucide-react';
import { exportToCsv } from '../../services/tallyXml';
import { ExportMenu } from '../common/ExportMenu';
import { backupService } from '../../services/backupService';
import { useTranslation } from '../../i18n/LanguageContext';

export const EditLogView: React.FC = () => {
  const { activeCompany, setActiveView } = useApp();
  const { tr } = useTranslation();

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

  const handleExportAuditCsv = () => {
    const headers = ['Timestamp', 'Version', 'Entity Type', 'Entity ID', 'Action', 'User', 'Reason', 'Row Hash', 'Prev Hash'];
    const rows = filtered.map((e) => [
      e.created_at,
      String(e.version_number),
      e.entity_type,
      e.entity_id,
      e.action,
      e.user_id,
      e.reason || '',
      e.row_hash || '',
      e.prev_hash || ''
    ]);
    exportToCsv(`AuditEditLog_${activeCompany?.name || 'LekhaPro'}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-app text-fg flex flex-col h-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-line gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-surface hover:bg-surface text-fg-muted"
            title="Back to Dashboard (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-fg flex items-center gap-2">
              <History className="w-5 h-5 text-accent" />
              <span>{tr('Audit Trail & Edit Log')}</span>
            </h1>
            <p className="text-xs text-fg-muted font-mono">
              {activeCompany?.name} • {tr('Companies Act 3(1) Compliant • Cryptographic SHA-256 Hash Chain')}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {verification && (
            <div
              className={`px-3 py-1 rounded text-xs font-mono font-bold flex items-center space-x-1.5 border ${
                verification.isValid
                  ? 'bg-app text-success border-success'
                  : 'bg-app text-danger border-danger'
              }`}
            >
              {verification.isValid ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              <span>{verification.isValid ? tr('Chain Valid: Untampered') : `${tr('Tampered')} (ID: ${verification.brokenId})`}</span>
            </div>
          )}

          <ExportMenu
            reportName="Audit_Trail"
            companyName={activeCompany?.name}
            columns={[
              { key: 'timestamp', label: 'Timestamp' },
              { key: 'entityType', label: 'Entity' },
              { key: 'entityId', label: 'Entity ID' },
              { key: 'action', label: 'Action' },
              { key: 'performedBy', label: 'User' },
              { key: 'reason', label: 'Reason' }
            ]}
            rows={filtered as any[]}
            onExportCsv={handleExportAuditCsv}
            buttonLabel={tr('Export')}
          />

          <button
            onClick={() => { void backupService.exportAuditorPack({ companyName: activeCompany?.name }); }}
            className="flex items-center space-x-1.5 bg-surface hover:border-accent text-accent px-3 py-1.5 rounded text-xs font-bold border border-line transition shadow-sm"
            title={tr('Export Complete CA / Auditor Pack ZIP (Reports + Edit Log)')}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr('Export CA Pack (.zip)')}</span>
          </button>

          <button
            onClick={handleVerifyChain}
            disabled={verifying}
            className="flex items-center space-x-1.5 bg-surface hover:bg-surface text-success px-3 py-1.5 rounded text-xs font-bold border border-line transition shadow-sm"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{tr(verifying ? 'Verifying...' : 'Verify Chain')}</span>
          </button>

          <button
            onClick={loadLogs}
            className="p-1.5 rounded bg-surface hover:bg-surface text-fg-muted border border-line"
            title="Refresh Logs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-2.5 rounded-lg border border-line">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-fg-muted font-mono text-xs mr-1">Entity:</span>
          {['ALL', 'voucher', 'ledger', 'stock_item', 'group', 'setting', 'cheque_register', 'cash_count', 'physical_stock_count', 'financial_year'].map((ent) => (
            <button
              key={ent}
              onClick={() => setSelectedEntity(ent)}
              className={`px-2 py-1 rounded font-mono font-semibold transition ${
                selectedEntity === ent ? 'bg-accent text-accent-fg font-bold' : 'bg-app text-fg-muted hover:text-accent-fg'
              }`}
            >
              {ent === 'ALL' ? 'All' : ent}
            </button>
          ))}

          <span className="text-fg-muted font-mono text-xs ml-3 mr-1">Action:</span>
          {['ALL', 'CREATE', 'ALTER', 'CANCEL', 'DELETE', 'SETTING', 'LOCK', 'UNLOCK', 'RESTORE'].map((act) => (
            <button
              key={act}
              onClick={() => setSelectedAction(act)}
              className={`px-2 py-1 rounded font-mono font-semibold transition ${
                selectedAction === act ? 'bg-accent text-accent-fg font-bold' : 'bg-app text-fg-muted hover:text-accent-fg'
              }`}
            >
              {act === 'ALL' ? 'All' : act}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-fg-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search audit trail..."
            className="w-full bg-app border border-line rounded pl-8 pr-3 py-1.5 text-xs text-fg placeholder-fg-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-surface border border-line rounded-lg overflow-hidden shadow-sm flex-1 flex flex-col">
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
