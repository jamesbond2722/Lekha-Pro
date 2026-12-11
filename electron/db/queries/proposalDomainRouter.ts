/**
 * LekhaPro: Phase P8 — Proposed Entries Domain Query Router
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  countPendingProposals,
  createProposals,
  editProposal,
  listProposals,
  postProposals,
  rejectProposal,
  undoProposal
} from '../../engine/proposals/proposalEngine';

export function executeProposalDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any,
  performedBy: string = 'owner'
): any {
  switch (queryName) {
    case 'proposal:create':
      return createProposals(db, params?.proposals || []);
    case 'proposal:list':
      return listProposals(db, params);
    case 'proposal:countPending':
      return countPendingProposals(db);
    case 'proposal:edit':
      return editProposal(db, params?.id, { reason: params?.reason, payload: params?.payload });
    case 'proposal:reject':
      return rejectProposal(db, params?.id, performedBy);
    case 'proposal:post':
      return postProposals(db, params?.ids || [], {
        performedBy,
        allOrNothing: Boolean(params?.allOrNothing),
        confirmHighValue: Boolean(params?.confirmHighValue)
      });
    case 'proposal:undo':
      return undoProposal(db, params?.id, performedBy);
    default:
      return undefined;
  }
}
