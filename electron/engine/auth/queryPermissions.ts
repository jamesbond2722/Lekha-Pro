/**
 * LekhaPro: permission names for plain database queries.
 * The router only lists the queries that change something important; every
 * other query is a read and needs no extra check.
 */

import type { Permission } from '../../engine/auth/authEngine';

const QUERY_PERMISSIONS: Record<string, Permission> = {
  'backup:create': 'backup.create',
  'backup:restore': 'backup.restore',
  'backup:prune': 'backup.create',
  'fy:close': 'lockDate.manage',
  'fy:reopen': 'lockDate.manage',
  'lock:setBooksLock': 'lockDate.manage',
  'lock:setVoucherTypeLock': 'lockDate.manage',
  'feature:set': 'settings.manage',
  'feature:setMultiple': 'settings.manage',
  'feature:resetToIndustry': 'settings.manage',
  'profile:set': 'settings.manage',
  'series:save': 'settings.manage',
  'ledger:applyRenames': 'master.alter',
  'ledger:removeUnused': 'master.delete',
  'printTemplate:save': 'settings.manage',
  'printTemplate:delete': 'settings.manage',
  'reportSchedule:save': 'settings.manage',
  'reportSchedule:delete': 'settings.manage'
};

export function permissionForQuery(queryName: string): Permission | null {
  return QUERY_PERMISSIONS[queryName] || null;
}
