import type { AppView } from '../../types';
import type { ResolvedHubEntry } from './hubTypes';

/** Makes the onActivate handler for a hub: choosing an "own tab" entry opens that tab. Other entries do nothing. */
export function makeOpenTabOnPick(openTab: (view: AppView, title?: string, metadata?: Record<string, unknown>) => void) {
  return ({ entry }: ResolvedHubEntry): void => {
    const t = entry.target;
    if (t.kind !== 'openTab') return;
    if (t.metadata) openTab(t.view, t.title, t.metadata);
    else openTab(t.view, t.title);
  };
}
