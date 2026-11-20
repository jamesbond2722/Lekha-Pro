/**
 * LekhaPro: withAudit Interceptor Wrapper
 * Rule 1.2: Strictly < 300 lines.
 * Rule 1.3: Every write goes through one SQLite transaction; edit log row commits in the same transaction.
 * 
 * Spec:
 * - Loads previous snapshot
 * - Runs the business mutation
 * - Computes deep diff by stable line IDs
 * - Computes cryptographic row hash chain
 * - Inserts audit_edit_log row inside the exact same database transaction
 * - Rolls back business write if log insert fails
 */

import type { SqliteDatabase } from '../../db/types';
import { canonicalJson, computeJsonDiff } from './canonicalJson';
import { insertEditLogRowQuery, EditLogAction } from '../../db/queries/editLogQueries';

export interface AuditContext {
  userId?: string;
  reason?: string | null;
  machineName?: string | null;
  appVersion?: string | null;
}

export interface WithAuditOptions<T> {
  db: SqliteDatabase;
  entityType: string;
  entityId: string;
  action?: EditLogAction;
  loadBefore: () => any;
  operation: () => T;
  loadAfter: (result: T) => any;
  context?: AuditContext;
}

/**
 * Executes a business write wrapped with audit logging inside a single atomic transaction.
 * If the audit log fails to record, the business write rolls back.
 */
export function withAudit<T>(options: WithAuditOptions<T>): T {
  const { db, entityType, entityId, loadBefore, operation, loadAfter, context } = options;

  const runWithAuditTx = db.transaction(() => {
    // 1. Capture snapshot before mutation
    const beforeObj = loadBefore();

    // 2. Execute business mutation
    const result = operation();

    // 3. Capture snapshot after mutation
    const afterObj = loadAfter(result);

    // 4. Compute canonical representations and deep diff
    const prevCanonical = beforeObj !== null && beforeObj !== undefined ? canonicalJson(beforeObj) : null;
    const currCanonical = afterObj !== null && afterObj !== undefined ? canonicalJson(afterObj) : null;
    const diff = computeJsonDiff(beforeObj, afterObj);

    // 5. Determine action
    let action = options.action;
    if (!action) {
      if (!beforeObj && afterObj) {
        action = 'CREATE';
      } else if (beforeObj && !afterObj) {
        action = 'DELETE';
      } else {
        action = 'ALTER';
      }
    }

    // 6. Record immutable version row into audit_edit_log in the same transaction
    insertEditLogRowQuery(db, {
      entity_type: entityType,
      entity_id: entityId,
      action,
      prev_snapshot_json: prevCanonical,
      curr_snapshot_json: currCanonical,
      changed_fields_json: diff ? JSON.stringify(diff) : null,
      reason: context?.reason ?? null,
      user_id: context?.userId || 'admin',
      machine_name: context?.machineName || 'localhost',
      app_version: context?.appVersion || '1.0.0'
    });

    return result;
  });

  return runWithAuditTx();
}
