/**
 * LekhaPro: Audit Edit Log Queries & Chain Verification
 * Rule 1.1: Integer paise/milli.
 * Rule 1.2: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import * as crypto from 'crypto';

export type EditLogAction =
  | 'CREATE'
  | 'ALTER'
  | 'CANCEL'
  | 'DELETE'
  | 'RESTORE'
  | 'LOCK'
  | 'UNLOCK'
  | 'LOGIN'
  | 'PRINT'
  | 'EXPORT'
  | 'SETTING';

export interface AuditEditLogRecord {
  id: string;
  entity_type: string;
  entity_id: string;
  version_number: number;
  action: EditLogAction;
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

/**
 * Computes cryptographic SHA-256 hash for an edit log entry.
 * Hash incorporates prev_hash, entity, version, action, snapshots, and timestamp.
 */
export function computeRowHash(params: {
  prev_hash: string | null;
  entity_type: string;
  entity_id: string;
  version_number: number;
  action: EditLogAction;
  curr_snapshot_json: string | null;
  created_at: string;
  user_id: string;
}): string {
  const payload = [
    params.prev_hash || 'GENESIS',
    params.entity_type,
    params.entity_id,
    params.version_number,
    params.action,
    params.curr_snapshot_json || '',
    params.user_id,
    params.created_at
  ].join('|');

  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Gets the latest version number and row hash for a given entity.
 */
export function getLatestEntityLogVersionQuery(
  db: SqliteDatabase,
  entityType: string,
  entityId: string
): { versionNumber: number; latestHash: string | null } {
  const row = db
    .prepare(
      `SELECT version_number, row_hash 
       FROM audit_edit_log 
       WHERE entity_type = ? AND entity_id = ? 
       ORDER BY version_number DESC 
       LIMIT 1`
    )
    .get(entityType, entityId) as { version_number: number; row_hash: string } | undefined;

  if (!row) {
    return { versionNumber: 0, latestHash: null };
  }
  return { versionNumber: row.version_number, latestHash: row.row_hash };
}

/**
 * Inserts a new immutable version row into audit_edit_log.
 */
export function insertEditLogRowQuery(
  db: SqliteDatabase,
  entry: {
    id?: string;
    entity_type: string;
    entity_id: string;
    action: EditLogAction;
    prev_snapshot_json?: string | null;
    curr_snapshot_json?: string | null;
    changed_fields_json?: string | null;
    reason?: string | null;
    user_id: string;
    machine_name?: string | null;
    app_version?: string | null;
    created_at?: string;
  }
): AuditEditLogRecord {
  const { versionNumber, latestHash } = getLatestEntityLogVersionQuery(db, entry.entity_type, entry.entity_id);
  const nextVersion = versionNumber + 1;
  const createdAt = entry.created_at || new Date().toISOString();
  const logId = entry.id || `ael_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;

  const rowHash = computeRowHash({
    prev_hash: latestHash,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    version_number: nextVersion,
    action: entry.action,
    curr_snapshot_json: entry.curr_snapshot_json ?? null,
    created_at: createdAt,
    user_id: entry.user_id
  });

  const stmt = db.prepare(`
    INSERT INTO audit_edit_log (
      id, entity_type, entity_id, version_number, action,
      prev_snapshot_json, curr_snapshot_json, changed_fields_json,
      reason, user_id, machine_name, app_version,
      prev_hash, row_hash, created_at
    ) VALUES (
      @id, @entity_type, @entity_id, @version_number, @action,
      @prev_snapshot_json, @curr_snapshot_json, @changed_fields_json,
      @reason, @user_id, @machine_name, @app_version,
      @prev_hash, @row_hash, @created_at
    )
  `);

  stmt.run({
    id: logId,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    version_number: nextVersion,
    action: entry.action,
    prev_snapshot_json: entry.prev_snapshot_json ?? null,
    curr_snapshot_json: entry.curr_snapshot_json ?? null,
    changed_fields_json: entry.changed_fields_json ?? null,
    reason: entry.reason ?? null,
    user_id: entry.user_id,
    machine_name: entry.machine_name || 'localhost',
    app_version: entry.app_version || '1.0.0',
    prev_hash: latestHash,
    row_hash: rowHash,
    created_at: createdAt
  });

  return db.prepare('SELECT * FROM audit_edit_log WHERE id = ?').get(logId) as AuditEditLogRecord;
}

/**
 * Retrieves all edit log versions for a specific entity.
 */
export function getEditLogsByEntityQuery(
  db: SqliteDatabase,
  entityType: string,
  entityId: string
): AuditEditLogRecord[] {
  return db
    .prepare(
      `SELECT * FROM audit_edit_log 
       WHERE entity_type = ? AND entity_id = ? 
       ORDER BY version_number ASC`
    )
    .all(entityType, entityId) as AuditEditLogRecord[];
}

/**
 * Retrieves paginated edit logs with optional filtering.
 */
export function getRecentEditLogsQuery(
  db: SqliteDatabase,
  filters?: {
    entity_type?: string;
    action?: string;
    user_id?: string;
    limit?: number;
    offset?: number;
  }
): AuditEditLogRecord[] {
  let sql = 'SELECT * FROM audit_edit_log WHERE 1=1';
  const params: any[] = [];

  if (filters?.entity_type) {
    sql += ' AND entity_type = ?';
    params.push(filters.entity_type);
  }
  if (filters?.action) {
    sql += ' AND action = ?';
    params.push(filters.action);
  }
  if (filters?.user_id) {
    sql += ' AND user_id = ?';
    params.push(filters.user_id);
  }

  sql += ' ORDER BY created_at DESC, version_number DESC';

  const limit = filters?.limit ?? 100;
  const offset = filters?.offset ?? 0;
  sql += ' LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return db.prepare(sql).all(...params) as AuditEditLogRecord[];
}

/**
 * Verifies cryptographic integrity of the edit log chain.
 * Returns isValid = true, or first broken row details if tampered.
 */
export function verifyEditLogChainQuery(
  db: SqliteDatabase
): { isValid: boolean; brokenId?: string; reason?: string } {
  const rows = db
    .prepare('SELECT * FROM audit_edit_log ORDER BY entity_type, entity_id, version_number ASC')
    .all() as AuditEditLogRecord[];

  const lastEntityHash = new Map<string, string>();

  for (const row of rows) {
    const key = `${row.entity_type}:${row.entity_id}`;
    const expectedPrev = lastEntityHash.get(key) || null;

    // Check version sequence
    if (row.version_number > 1 && row.prev_hash !== expectedPrev) {
      return {
        isValid: false,
        brokenId: row.id,
        reason: `Previous hash mismatch on ${key} v${row.version_number}. Expected ${expectedPrev}, found ${row.prev_hash}`
      };
    }

    // Skip re-computing row_hash for migrated legacy rows
    if (!row.row_hash.startsWith('legacy_')) {
      const computed = computeRowHash({
        prev_hash: row.prev_hash,
        entity_type: row.entity_type,
        entity_id: row.entity_id,
        version_number: row.version_number,
        action: row.action,
        curr_snapshot_json: row.curr_snapshot_json,
        created_at: row.created_at,
        user_id: row.user_id
      });

      if (computed !== row.row_hash) {
        return {
          isValid: false,
          brokenId: row.id,
          reason: `Row hash mismatch on ${key} v${row.version_number}. Data was tampered.`
        };
      }
    }

    lastEntityHash.set(key, row.row_hash);
  }

  return { isValid: true };
}
