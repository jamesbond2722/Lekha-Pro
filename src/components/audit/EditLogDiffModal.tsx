import React, { useState, useEffect } from 'react';
import { AuditEditLogEntry } from '../../services/editLogService';
import { X, ShieldCheck, ArrowRight, Eye, EyeOff } from 'lucide-react';

interface EditLogDiffModalProps {
  entry: AuditEditLogEntry | null;
  onClose: () => void;
}

export const EditLogDiffModal: React.FC<EditLogDiffModalProps> = ({ entry, onClose }) => {
  const [alteredOnly, setAlteredOnly] = useState(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'F12') {
        e.preventDefault();
        setAlteredOnly((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!entry) return null;

  const prevObj = entry.prev_snapshot_json ? JSON.parse(entry.prev_snapshot_json) : null;
  const currObj = entry.curr_snapshot_json ? JSON.parse(entry.curr_snapshot_json) : null;
  const changedFields = entry.changed_fields_json ? JSON.parse(entry.changed_fields_json) : {};

  // Build combined keys for inspection
  const allKeys = Array.from(
    new Set([...Object.keys(prevObj || {}), ...Object.keys(currObj || {})])
  ).sort();

  const displayedKeys = alteredOnly ? Object.keys(changedFields) : allKeys;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-amber-500 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col font-sans animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[#1B3A5B] px-5 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="font-mono text-xs bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-extrabold uppercase">
              {entry.action} • v{entry.version_number}
            </span>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wider font-mono">
                {entry.entity_type.toUpperCase()}: {entry.entity_id}
              </h2>
              <p className="text-[11px] text-slate-300 font-mono">
                {new Date(entry.created_at).toLocaleString()} • User: {entry.user_id} • App: {entry.app_version || '1.0'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setAlteredOnly(!alteredOnly)}
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-[#132B47] hover:bg-[#1D4068] text-amber-300 border border-[#2D5079] text-xs font-mono"
              title="Toggle Altered Values Only (F12)"
            >
              {alteredOnly ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{alteredOnly ? 'Show All Fields [F12]' : 'Altered Only [F12]'}</span>
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#254F7C]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Reason banner if present */}
        {entry.reason && (
          <div className="bg-[#0C1B2E] px-5 py-2 border-b border-[#1E3B5C] text-xs text-slate-300 flex items-center space-x-2">
            <span className="text-amber-400 font-bold font-mono">Reason:</span>
            <span>{entry.reason}</span>
          </div>
        )}

        {/* Diff Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="overflow-x-auto border border-[#22446A] rounded-lg bg-[#0A1828]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#142D4B] border-b border-[#23456C] font-mono text-slate-300 uppercase text-[10px]">
                  <th className="py-2 px-3 w-1/4">Field / Property</th>
                  <th className="py-2 px-3 w-3/8 text-rose-300">Previous Value</th>
                  <th className="py-2 px-3 w-3/8 text-emerald-300">New Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#17304D] font-mono">
                {displayedKeys.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-slate-400">
                      {alteredOnly ? 'No altered fields detected.' : 'No fields found.'}
                    </td>
                  </tr>
                ) : (
                  displayedKeys.map((key) => {
                    const isChanged = key in changedFields;
                    const prevVal = isChanged ? changedFields[key].before : prevObj?.[key];
                    const currVal = isChanged ? changedFields[key].after : currObj?.[key];

                    return (
                      <tr key={key} className={isChanged ? 'bg-amber-950/20' : 'hover:bg-[#0E2034]'}>
                        <td className="py-2 px-3 text-slate-200 font-semibold flex items-center gap-1.5">
                          {isChanged && <span className="text-amber-400">●</span>}
                          <span>{key}</span>
                        </td>
                        <td className="py-2 px-3 text-rose-300 bg-rose-950/10 break-all">
                          {prevVal !== null && prevVal !== undefined ? (
                            typeof prevVal === 'object' ? JSON.stringify(prevVal) : String(prevVal)
                          ) : (
                            <span className="text-slate-500 italic">null / none</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-emerald-300 bg-emerald-950/10 break-all">
                          {currVal !== null && currVal !== undefined ? (
                            typeof currVal === 'object' ? JSON.stringify(currVal) : String(currVal)
                          ) : (
                            <span className="text-slate-500 italic">null / none</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Cryptographic Hash Chain Footer */}
          <div className="bg-[#0C1B2E] border border-[#1E3B5C] rounded-lg p-3 text-[11px] font-mono space-y-1.5">
            <div className="flex items-center space-x-1.5 text-emerald-400 font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>Immutable Cryptographic SHA-256 Hash Chain Proof</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-300">
              <div className="truncate">
                <span className="text-slate-400">Previous Hash: </span>
                <span className="text-slate-300">{entry.prev_hash || 'GENESIS (Initial Version)'}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-400">Row Hash: </span>
                <span className="text-amber-300 font-bold">{entry.row_hash}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#1B3A5B] px-5 py-2.5 border-t border-[#2C4F76] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};
