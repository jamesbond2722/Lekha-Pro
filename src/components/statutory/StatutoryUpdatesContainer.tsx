import React, { useState } from 'react';
import { StatutoryUpdatesView, type StatutoryReleaseSummary } from './StatutoryUpdatesView';
import { pushToast } from '../../services/notificationStore';

export const StatutoryUpdatesContainer: React.FC = () => {
  const [releases, setReleases] = useState<StatutoryReleaseSummary[]>([]);

  return (
    <StatutoryUpdatesView
      currentVersion={releases[0]?.packVersion || '2026.04.1'}
      releases={releases}
      onPreviewPackText={async (rawText) => {
        try {
          const parsed = JSON.parse(rawText);
          if (!parsed?.header?.packVersion || !Array.isArray(parsed?.entries)) {
            return { ok: false, error: 'Invalid .lekhapack format: missing header or entries.' };
          }
          return {
            ok: true,
            preview: {
              packId: parsed.header.packId || 'pack',
              packVersion: parsed.header.packVersion,
              releaseDate: parsed.header.releaseDate || '',
              appliesFrom: parsed.header.appliesFrom || '',
              releaseNotes: parsed.header.releaseNotes || { en: 'Statutory update' },
              addedCount: parsed.entries.length,
              updatedCount: 0,
              conflictCount: 0,
              unchangedCount: 0,
              items: parsed.entries.map((e: any) => ({
                key: e.key,
                domain: e.domain,
                label: e.label,
                status: 'added',
                beforeValueRaw: null,
                afterValueRaw: String(e.valueRaw ?? ''),
                unit: e.unit || '',
                effectiveFrom: e.effectiveFrom || '',
                legalReference: e.legalReference || '',
                linkedTargets: e.linkedTargets || [],
              })),
            },
          };
        } catch {
          return { ok: false, error: 'Could not read .lekhapack JSON file.' };
        }
      }}
      onApplyPackText={async (rawText) => {
        const parsed = JSON.parse(rawText);
        const rel: StatutoryReleaseSummary = {
          releaseId: `rel_${Date.now()}`,
          packVersion: parsed.header.packVersion,
          releaseDate: parsed.header.releaseDate || new Date().toISOString().slice(0, 10),
          appliedAt: new Date().toISOString(),
          appliedCount: parsed.entries?.length || 0,
        };
        setReleases((prev) => [rel, ...prev]);
        return { ok: true, appliedCount: rel.appliedCount };
      }}
      onRollbackRelease={async (releaseId) => {
        setReleases((prev) =>
          prev.map((r) => (r.releaseId === releaseId ? { ...r, rolledBackAt: new Date().toISOString() } : r)),
        );
        pushToast({ tone: 'info', title: 'Statutory pack rolled back cleanly' });
      }}
      onRunRuleDataCheck={async () => []}
    />
  );
};
