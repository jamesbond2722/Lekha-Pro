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
        return 'bg-app text-success border border-success';
      case 'ALTER':
        return 'bg-app text-accent border border-accent';
      case 'CANCEL':
      case 'DELETE':
        return 'bg-app text-danger border border-danger';
      case 'RESTORE':
        return 'bg-app text-accent border border-accent';
      default:
        return 'bg-surface text-fg-muted border border-line';
    }
  };

  return (
    <div className="overflow-x-auto flex-1">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-surface border-b border-line font-mono text-fg-muted uppercase text-xs">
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
          className="divide-y divide-line"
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
                isSelected ? 'bg-surface ring-1 ring-accent font-semibold text-fg' : 'hover:bg-surface'
              }`}
            >
              <td className="py-2 px-3 font-mono text-fg-muted text-xs whitespace-nowrap">
                {new Date(item.created_at).toLocaleString()}
              </td>
              <td className="py-2 px-3 font-bold uppercase text-accent font-mono text-xs">
                {item.entity_type}
              </td>
              <td className="py-2 px-3 text-fg font-mono text-xs">
                {item.entity_id}
              </td>
              <td className="py-2 px-2 text-center font-mono font-bold text-accent">
                v{item.version_number}
              </td>
              <td className="py-2 px-3 text-center">
                <span className={`px-2 py-0.5 rounded text-xs font-mono font-bold uppercase ${getActionBadge(item.action)}`}>
                  {item.action}
                </span>
              </td>
              <td className="py-2 px-3 text-fg-muted font-mono text-xs">
                {item.user_id}
              </td>
              <td className="py-2 px-3 text-fg-muted truncate max-w-xs text-xs">
                {item.reason || '-'}
              </td>
              <td className="py-2 px-3 text-right font-mono text-fg-muted text-xs">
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
                  className="p-1 hover:text-accent text-fg-muted hover:bg-surface rounded"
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
