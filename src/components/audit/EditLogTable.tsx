import React from 'react';
import { AuditEditLogEntry } from '../../services/editLogService';
import { KeyboardList } from '../common/KeyboardList';
import { Shield, Eye } from 'lucide-react';

interface EditLogTableProps {
  entries: AuditEditLogEntry[];
  onSelect: (entry: AuditEditLogEntry) => void;
  onEsc: () => void;
}

export const EditLogTable: React.FC<EditLogTableProps> = ({ entries, onSelect, onEsc }) => {
  const getActionBadge = (action: string) => {
    switch (action) {
      case 'CREATE':
        return 'bg-emerald-950 text-emerald-300 border border-emerald-800';
      case 'ALTER':
        return 'bg-amber-950 text-amber-300 border border-amber-800';
      case 'CANCEL':
      case 'DELETE':
        return 'bg-rose-950 text-rose-300 border border-rose-800';
      case 'RESTORE':
        return 'bg-sky-950 text-sky-300 border border-sky-800';
      default:
        return 'bg-slate-800 text-slate-300 border border-slate-700';
    }
  };

  return (
    <div className="overflow-x-auto flex-1">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-[#142D4B] border-b border-[#23456C] font-mono text-slate-300 uppercase text-[10px]">
            <th className="py-2.5 px-3">Date & Time</th>
            <th className="py-2.5 px-3">Entity Type</th>
            <th className="py-2.5 px-3">Entity ID</th>
            <th className="py-2.5 px-2 text-center">Version</th>
            <th className="py-2.5 px-3 text-center">Action</th>
            <th className="py-2.5 px-3">User</th>
            <th className="py-2.5 px-3">Reason / Details</th>
            <th className="py-2.5 px-3 font-mono text-right">Row Hash</th>
            <th className="py-2.5 px-2 text-center">View</th>
          </tr>
        </thead>
        <KeyboardList
          as="tbody"
          className="divide-y divide-[#17304D]"
          items={entries}
          getKey={(item) => item.id}
          getText={(item) => `${item.entity_type} ${item.entity_id} v${item.version_number}`}
          onEnter={onSelect}
          onEsc={onEsc}
          emptyMessage="No audit edit log records found matching your filters."
          renderItem={(item, idx, isSelected) => (
            <tr
              key={item.id}
              onClick={() => onSelect(item)}
              className={`cursor-pointer transition ${
                isSelected ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white' : 'hover:bg-[#142C48]'
              }`}
            >
              <td className="py-2 px-3 font-mono text-slate-300 text-[11px] whitespace-nowrap">
                {new Date(item.created_at).toLocaleString()}
              </td>
              <td className="py-2 px-3 font-bold uppercase text-sky-300 font-mono text-[11px]">
                {item.entity_type}
              </td>
              <td className="py-2 px-3 text-white font-mono text-[11px]">
                {item.entity_id}
              </td>
              <td className="py-2 px-2 text-center font-mono font-bold text-amber-300">
                v{item.version_number}
              </td>
              <td className="py-2 px-3 text-center">
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${getActionBadge(item.action)}`}>
                  {item.action}
                </span>
              </td>
              <td className="py-2 px-3 text-slate-300 font-mono text-[11px]">
                {item.user_id}
              </td>
              <td className="py-2 px-3 text-slate-300 truncate max-w-xs text-[11px]">
                {item.reason || '-'}
              </td>
              <td className="py-2 px-3 text-right font-mono text-slate-400 text-[10px]">
                <span title={item.row_hash}>
                  {item.row_hash ? item.row_hash.substring(0, 10) + '...' : '-'}
                </span>
              </td>
              <td className="py-2 px-2 text-center">
                <button
                  type="button"
                  title="View Side-by-Side Diff"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(item);
                  }}
                  className="p-1 hover:text-amber-300 text-slate-400 hover:bg-[#1E3B5C] rounded"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          )}
        />
      </table>
    </div>
  );
};
