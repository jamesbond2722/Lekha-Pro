/**
 * LekhaPro: Frontend Edit Log Service
 * Interfaces with Electron SQLite IPC for audit_edit_log
 */

export interface AuditEditLogEntry {
  id: string;
  entity_type: string;
  entity_id: string;
  version_number: number;
  action: 'CREATE' | 'ALTER' | 'CANCEL' | 'DELETE' | 'RESTORE' | 'LOCK' | 'UNLOCK' | 'LOGIN' | 'PRINT' | 'EXPORT' | 'SETTING';
  prev_snapshot_json: string | null;
  curr_snapshot_json: string | null;
  changed_fields_json: string | null;
  reason: string | null;
  user_id: string;
  machine_name: string | null;
  app_version: string | null;
  prev_hash: string | null;
  row_hash: string;
  created_at: string;
}

export interface VerifyChainResult {
  isValid: boolean;
  brokenId?: string;
  reason?: string;
}

export async function fetchRecentEditLogs(filters?: {
  entity_type?: string;
  action?: string;
  user_id?: string;
  limit?: number;
  offset?: number;
}): Promise<AuditEditLogEntry[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('editLog:getRecent', filters);
      return res || [];
    } catch (err) {
      console.error('Failed to fetch recent edit logs:', err);
      return [];
    }
  }
  return [];
}

export async function fetchEntityEditLogs(
  entityType: string,
  entityId: string
): Promise<AuditEditLogEntry[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('editLog:getByEntity', { entity_type: entityType, entity_id: entityId });
      return res || [];
    } catch (err) {
      console.error('Failed to fetch entity edit logs:', err);
      return [];
    }
  }
  return [];
}

export async function verifyAuditChain(): Promise<VerifyChainResult> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('editLog:verifyChain');
      return res || { isValid: false, reason: 'No response from database' };
    } catch (err: any) {
      return { isValid: false, reason: err?.message || String(err) };
    }
  }
  return { isValid: true };
}

export async function insertEditLogEntry(entry: {
  entity_type: string;
  entity_id: string;
  action: 'CREATE' | 'ALTER' | 'CANCEL' | 'DELETE' | 'RESTORE' | 'LOCK' | 'UNLOCK' | 'LOGIN' | 'PRINT' | 'EXPORT' | 'SETTING';
  prev_snapshot?: any;
  curr_snapshot?: any;
  reason?: string;
}): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('editLog:insert', entry);
      return res?.success === true;
    } catch (err) {
      console.error('Failed to insert edit log entry:', err);
    }
  }
  return false;
}
