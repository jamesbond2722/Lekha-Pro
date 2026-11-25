/**
 * Which organisation types the Create Company wizard may offer, and how ready
 * each one really is.
 *
 * Nothing here names a type by hand: the list comes from
 * `electron/templates/entity_registry.json`, and the status in that file is
 * written by `npm run readiness` after it actually creates a company of that
 * type and checks the result.
 */

export type EntityStatus = 'ready' | 'partly_ready' | 'coming_soon' | 'available';

export interface EntityRegistryEntry {
  id: string;
  label: string;
  group: string | null;
  order: number | null;
  status: EntityStatus;
  capitalLabel?: string;
  partnerRecords?: boolean;
  entityTemplate?: string | null;
}

export type EntityRegistry = Record<string, EntityRegistryEntry>;

export interface EntityGroup {
  key: string;
  title: string;
}

/** The groups from Design D5.1, in the order the owner reads them. */
export const ENTITY_GROUPS: EntityGroup[] = [
  { key: 'firms', title: 'Individuals and firms' },
  { key: 'companies', title: 'Companies' },
  { key: 'trusts', title: 'Trusts and societies' }
];

/** A type may be created only when a real company of that type was proven. */
export function isEntityCreatable(entry: EntityRegistryEntry | undefined): boolean {
  if (!entry) return false;
  if (entry.status === 'coming_soon') return false;
  if (!entry.entityTemplate) return false;
  return entry.status === 'ready' || entry.status === 'partly_ready' || entry.status === 'available';
}

export function readinessLabel(status: EntityStatus): { text: string; tone: 'success' | 'warning' | 'muted' } {
  if (status === 'ready' || status === 'available') {
    return { text: 'Ready', tone: 'success' };
  }
  if (status === 'partly_ready') {
    return { text: 'Partly ready', tone: 'warning' };
  }
  return { text: 'Coming soon', tone: 'muted' };
}

export interface GroupedEntities {
  group: EntityGroup;
  entries: EntityRegistryEntry[];
}

/**
 * Every type the wizard must show, grouped and ordered. Entries with no group
 * are internal aliases kept for old company files; they are not offered.
 */
export function groupEntitiesForWizard(registry: EntityRegistry): GroupedEntities[] {
  const visible = Object.values(registry).filter((entry) => entry.group && entry.order !== null);

  return ENTITY_GROUPS.map((group) => ({
    group,
    entries: visible
      .filter((entry) => entry.group === group.key)
      .sort((a, b) => (a.order || 0) - (b.order || 0))
  })).filter((section) => section.entries.length > 0);
}

/** The type the wizard should start on: the first one that can really be created. */
export function firstCreatableEntity(grouped: GroupedEntities[]): EntityRegistryEntry | null {
  for (const section of grouped) {
    const found = section.entries.find((entry) => isEntityCreatable(entry));
    if (found) return found;
  }
  return null;
}
