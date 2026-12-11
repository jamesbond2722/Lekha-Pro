/**
 * gstr2bQueryPermissions.ts
 * ---------------------------------------------------------------------------
 * Batch 3 permission registrations. Antigravity appends the exported map
 * to `queryPermissions.ts` (does not overwrite). Append-only by design.
 * ---------------------------------------------------------------------------
 */

export type Batch3Permission = 'read' | 'write' | 'admin';

export const GSTR2B_QUERY_PERMISSIONS: Record<string, Batch3Permission> = {
  gstr2bLoadRows: 'read',
  gstr2bLoadBooks: 'read',
  gstr2bSaveImport: 'write',
  gstr2bRunMatch: 'write',
  gstr2bSetAction: 'write',
  gstr2bExportCsv: 'read',
  itcReversalLoadPeriod: 'read',
  itcReversalPostJournal: 'write',
};
