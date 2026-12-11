/**
 * LekhaPro: permission names for plain database queries.
 * The router only lists the queries that change something important; every
 * other query is a read and needs no extra check.
 */

import type { Permission } from '../../engine/auth/authEngine';

const QUERY_PERMISSIONS: Record<string, Permission> = {
  'backup:create': 'backup.create',
  'backup:ensureFresh': 'backup.create',
  'proposal:create': 'voucher.create',
  'proposal:edit': 'voucher.create',
  'proposal:reject': 'voucher.create',
  'proposal:post': 'voucher.create',
  'proposal:undo': 'voucher.cancel',
  'backup:restore': 'backup.restore',
  'backup:prune': 'backup.create',
  'fy:close': 'lockDate.manage',
  'fy:reopen': 'lockDate.manage',
  'lock:setBooksLock': 'lockDate.manage',
  'lock:setVoucherTypeLock': 'lockDate.manage',
  'company:saveSettings': 'settings.manage',
  'company:saveInventoryPolicy': 'settings.manage',
  'ledger:insert': 'master.create',
  'ledger:update': 'master.alter',
  'ledger:delete': 'master.delete',
  'group:insert': 'master.create',
  'group:update': 'master.alter',
  'group:delete': 'master.delete',
  'stock:insert': 'master.create',
  'stock:update': 'master.alter',
  'stock:delete': 'master.delete',
  'stockGroup:insert': 'master.create',
  'stockGroup:update': 'master.alter',
  'stockGroup:delete': 'master.delete',
  'category:insert': 'master.create',
  'category:update': 'master.alter',
  'category:delete': 'master.delete',
  'unit:insert': 'master.create',
  'unit:update': 'master.alter',
  'unit:delete': 'master.delete',
  'godown:insert': 'master.create',
  'godown:update': 'master.alter',
  'godown:delete': 'master.delete',
  'godown:saveOpeningBalances': 'master.alter',
  'partner:insert': 'master.create',
  'partner:update': 'master.alter',
  'voucher:insert': 'voucher.create',
  'voucher:cancel': 'voucher.cancel',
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
  'reportSchedule:delete': 'settings.manage',
  'recurring:save': 'voucher.create',
  'recurring:post': 'voucher.create',
  'recurring:delete': 'voucher.cancel',
  'scan:analyze': 'voucher.create',
  'scan:markPosted': 'voucher.create',
  'scan:saveTemplate': 'voucher.create',
  'scan:saveAlias': 'voucher.create',
  // Batch 3 & 6 GSTR-2B, ITC Reversals & Applicability
  'gst:saveApplicabilityProfile': 'settings.manage',
  'gst:saveThreshold': 'settings.manage',
  'gst:markPeriodFiled': 'voucher.create',
  gstr2bSaveImport: 'voucher.create',
  gstr2bRunMatch: 'voucher.create',
  gstr2bSetAction: 'voucher.create',
  itcReversalPostJournal: 'voucher.create',
  // Batch 4 HSN & Statutory Packs
  hsnUpsertMany: 'master.alter',
  hsnMarkOverride: 'master.alter',
  statutoryPackCommit: 'settings.manage',
  bulkApplyHsn: 'master.alter',
  saveTdsTcsOverride: 'settings.manage',
  // Batch 5 Offline AI Plugin Studio
  pluginValidate: 'settings.manage',
  pluginInstall: 'settings.manage',
  pluginUninstall: 'settings.manage',
  pluginToggle: 'settings.manage',
  pluginSavePrompt: 'settings.manage'
};

export function permissionForQuery(queryName: string): Permission | null {
  return QUERY_PERMISSIONS[queryName] || null;
}
