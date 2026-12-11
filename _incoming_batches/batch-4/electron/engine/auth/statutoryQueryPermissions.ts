/**
 * statutoryQueryPermissions.ts
 * ---------------------------------------------------------------------------
 * Batch 4 permission registrations. Antigravity appends the exported map to
 * `queryPermissions.ts` (does not overwrite). Append-only by design.
 *
 * Query names route through `statutoryDomainRouter.ts` â€” never through
 * `gstDomainRouter.ts` (Batch 4 isolation rule Â§3.12).
 * ---------------------------------------------------------------------------
 */

export type Batch4Permission = 'read' | 'write' | 'admin';

export const STATUTORY_QUERY_PERMISSIONS: Record<string, Batch4Permission> = {
  hsnSearch: 'read',
  hsnGetByCode: 'read',
  hsnUpsertMany: 'write',
  hsnMarkOverride: 'write',
  statutoryPackPreview: 'read',
  statutoryPackCommit: 'write',
  statutoryPackHistory: 'read',
  bulkApplyHsn: 'write',
  loadBulkHsnRows: 'read',
  loadTdsTcsOverrides: 'read',
  saveTdsTcsOverride: 'write',
};
