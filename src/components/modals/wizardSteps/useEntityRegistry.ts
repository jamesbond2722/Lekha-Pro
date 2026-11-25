import { useCallback, useEffect, useState } from 'react';
import { getLekhaDb } from '../../../services/storage';
import {
  firstCreatableEntity,
  groupEntitiesForWizard,
  type EntityRegistry,
  type EntityRegistryEntry,
  type GroupedEntities
} from '../../../shared/entityReadiness';

export interface EntityRegistryState {
  registry: EntityRegistry | null;
  grouped: GroupedEntities[];
  loading: boolean;
  error: string | null;
  firstEntry: EntityRegistryEntry | null;
  reload: () => Promise<void>;
}

/**
 * Reads the organisation-type list from the main process. The list and each
 * type's readiness come from one template file, so the wizard never keeps its
 * own hand-written copy of the types.
 */
export function useEntityRegistry(): EntityRegistryState {
  const [registry, setRegistry] = useState<EntityRegistry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const db = getLekhaDb();
      if (!db?.getEntityRegistry) {
        throw new Error(
          'The organisation-type list is only available in the desktop app. Start it with "npm run desktop".'
        );
      }
      const res = await db.getEntityRegistry();
      if (!res?.success) {
        throw new Error(res?.error || 'The organisation-type list could not be read.');
      }
      setRegistry(res.data as EntityRegistry);
    } catch (err: any) {
      setError(err?.message || 'The organisation-type list could not be read.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const grouped = registry ? groupEntitiesForWizard(registry) : [];

  return {
    registry,
    grouped,
    loading,
    error,
    firstEntry: firstCreatableEntity(grouped),
    reload
  };
}
