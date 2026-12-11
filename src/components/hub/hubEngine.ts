import type { HubEntry, ResolvedHubEntry } from './hubTypes';

export interface HubEnv {
  /** True when the screen exists and is switched on in releaseScope. */
  isViewEnabled: (view: string) => boolean;
  /** true / false when known, undefined while the feature switches are still loading. */
  isFeatureOn: (key: string) => boolean | undefined;
  /** True when the open company keeps partner records. Entries with requires: 'partners' are hidden otherwise. */
  hasPartners?: boolean;
}

/**
 * Decides which entries a hub shows. A screen that is not enabled is hidden (no dead link).
 * A feature that is switched off keeps the entry visible but locked, so the user can turn it on.
 * While the switches are loading (undefined) the entry is treated as ready, like the voucher type list.
 */
export function resolveHubEntries(entries: HubEntry[], env: HubEnv): ResolvedHubEntry[] {
  const out: ResolvedHubEntry[] = [];
  for (const entry of entries) {
    if (!env.isViewEnabled(entry.releaseView)) continue;
    if (entry.requires === 'partners' && !env.hasPartners) continue;
    const locked = entry.featureKey ? env.isFeatureOn(entry.featureKey) === false : false;
    out.push({ entry, state: locked ? 'locked' : 'ready' });
  }
  return out;
}

/** Moves the highlighted row by delta and stops at the first or last row. */
export function moveSelection(index: number, length: number, delta: number): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, index + delta));
}

/** Reads a requested section id from tab metadata (deep link). */
export function sectionFromMetadata(meta: unknown): string | undefined {
  const s = (meta as { section?: unknown } | null | undefined)?.section;
  return typeof s === 'string' && s ? s : undefined;
}

/**
 * Picks the section to open: the deep-link request first, then the one remembered from last time,
 * then the hub default, then the first visible entry. Ids that are not visible are skipped.
 */
export function pickSection(
  visible: ResolvedHubEntry[],
  requested: string | undefined,
  remembered: string | null | undefined,
  defaultId: string
): string | undefined {
  const has = (id: string | null | undefined): id is string => !!id && visible.some((v) => v.entry.id === id);
  if (has(requested)) return requested;
  if (has(remembered)) return remembered;
  if (has(defaultId)) return defaultId;
  return visible[0]?.entry.id;
}
