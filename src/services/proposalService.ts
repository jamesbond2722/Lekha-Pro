import { runDbQuery } from './dbBridge';
import type {
  CreateProposalInput,
  PostProposalItemResult,
  ProposedEntryRecord
} from '../../electron/engine/proposals/proposalTypes';

export const PROPOSAL_CHANGED_EVENT = 'lekha:proposals-changed';

function notifyChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROPOSAL_CHANGED_EVENT));
  }
}

export const proposalService = {
  async list(filter?: { status?: string; sourceType?: string }): Promise<ProposedEntryRecord[]> {
    return runDbQuery<ProposedEntryRecord[]>('proposal:list', filter || {});
  },

  async countPending(): Promise<number> {
    try {
      return await runDbQuery<number>('proposal:countPending');
    } catch {
      return 0;
    }
  },

  async create(proposals: CreateProposalInput[]): Promise<{ createdCount: number; skippedDuplicates: number; ids: string[] }> {
    const res = await runDbQuery<{ createdCount: number; skippedDuplicates: number; ids: string[] }>('proposal:create', { proposals });
    notifyChanged();
    return res;
  },

  async reject(id: string): Promise<boolean> {
    const res = await runDbQuery<boolean>('proposal:reject', { id });
    notifyChanged();
    return res;
  },

  async post(ids: string[], opts?: { allOrNothing?: boolean; confirmHighValue?: boolean }): Promise<PostProposalItemResult[]> {
    const res = await runDbQuery<PostProposalItemResult[]>('proposal:post', {
      ids,
      allOrNothing: opts?.allOrNothing,
      confirmHighValue: opts?.confirmHighValue
    });
    notifyChanged();
    return res;
  },

  async undo(id: string): Promise<{ ok: boolean; error?: string }> {
    const res = await runDbQuery<{ ok: boolean; error?: string }>('proposal:undo', { id });
    notifyChanged();
    return res;
  }
};
