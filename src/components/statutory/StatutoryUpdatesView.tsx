import React, { useState } from 'react';
import { CheckCircle2, FileUp, RotateCcw, ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Toolbar } from '../ui/Toolbar';
import { Button } from '../ui/Button';
import { StatusChip } from '../ui/StatusChip';
import { pushToast } from '../../services/notificationStore';
import type { LekhaPackPreviewResult } from '../../../electron/engine/statutory/lekhapackImporter';

export interface StatutoryReleaseSummary {
  releaseId: string;
  packVersion: string;
  releaseDate: string;
  appliedAt: string;
  appliedCount: number;
  rolledBackAt?: string | null;
}

export interface StatutoryUpdatesViewProps {
  currentVersion: string;
  releases: StatutoryReleaseSummary[];
  onPreviewPackText: (rawText: string) => Promise<{ ok: boolean; error?: string; preview?: LekhaPackPreviewResult }>;
  onApplyPackText: (rawText: string, overwriteKeys: string[]) => Promise<{ ok: boolean; appliedCount: number }>;
  onRollbackRelease: (releaseId: string) => Promise<void>;
  onRunRuleDataCheck: () => Promise<Array<{ voucherNumber: string; date: string; detail: string }>>;
}

/**
 * Phase 5A Statutory Updates Screen (Gateway -> Statutory Updates / Part B):
 * Allows offline drag-and-drop upload of signed `.lekhapack` files, previews
 * every Before/After rule change, resolves user-override conflicts, applies
 * with auto-backup, and supports one-click Rollback.
 */
export const StatutoryUpdatesView: React.FC<StatutoryUpdatesViewProps> = ({
  currentVersion,
  releases,
  onPreviewPackText,
  onApplyPackText,
  onRollbackRelease,
  onRunRuleDataCheck,
}) => {
  const [rawPackText, setRawPackText] = useState<string>('');
  const [preview, setPreview] = useState<LekhaPackPreviewResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [overwriteKeys, setOverwriteKeys] = useState<Set<string>>(() => new Set());
  const [ruleAlerts, setRuleAlerts] = useState<Array<{ voucherNumber: string; date: string; detail: string }>>([]);
  const [busy, setBusy] = useState(false);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setVerifyError(null);
    setPreview(null);
    const text = await file.text();
    setRawPackText(text);
    setBusy(true);
    try {
      const res = await onPreviewPackText(text);
      if (!res.ok || !res.preview) {
        setVerifyError(res.error || 'Could not verify update file.');
      } else {
        setPreview(res.preview);
        setOverwriteKeys(new Set());
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleOverwrite = (key: string) => {
    setOverwriteKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleConfirmApply = async () => {
    if (!rawPackText || !preview) return;
    setBusy(true);
    try {
      const applied = await onApplyPackText(rawPackText, Array.from(overwriteKeys));
      if (applied.ok) {
        pushToast({
          tone: 'success',
          title: `Statutory Pack ${preview.packVersion} applied`,
          detail: `${applied.appliedCount} rule(s) updated after automatic backup.`,
        });
        const impacts = await onRunRuleDataCheck();
        setRuleAlerts(impacts);
        setPreview(null);
        setRawPackText('');
      }
    } finally {
      setBusy(false);
    }
  };

  const latestActiveRelease = releases.find((r) => !r.rolledBackAt);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app text-fg overflow-y-auto">
      <Toolbar
        title="Statutory Updates (One-File Refresh)"
        subtitle="100% offline signed .lekhapack updates for GST, TDS/TCS, Income Tax, ITC & Depreciation"
        rightSlot={
          <StatusChip tone="eligible">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Statutory Data v{currentVersion || '2026.04.1'}</span>
          </StatusChip>
        }
      />

      <div className="p-4 space-y-4 max-w-5xl w-full mx-auto text-xs">
        {/* Upload Zone */}
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          className="block cursor-pointer rounded-lg border-2 border-dashed border-line hover:border-accent bg-surface p-6 text-center transition"
        >
          <input
            type="file"
            accept=".lekhapack,.json"
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />
          <FileUp className="w-7 h-7 text-accent mx-auto mb-2" />
          <div className="text-sm font-semibold text-fg">
            Drop your downloaded .lekhapack file here, or click to browse
          </div>
          <p className="text-fg-muted mt-1">
            Every update is cryptographically verified offline and backed up automatically before applying.
          </p>
        </label>

        {verifyError && (
          <div role="alert" className="p-3 rounded-lg border border-danger/40 bg-[var(--danger-soft)] text-danger font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{verifyError}</span>
          </div>
        )}

        {/* Before / After Preview Table */}
        {preview && (
          <section className="bg-surface border border-line rounded-lg overflow-hidden space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
              <div>
                <h2 className="text-sm font-bold text-fg">
                  Preview Update Pack v{preview.packVersion} (Effective {preview.appliesFrom})
                </h2>
                <p className="text-fg-secondary mt-0.5">{preview.releaseNotes.en}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusChip tone="eligible">+{preview.addedCount} Added</StatusChip>
                <StatusChip tone="pending">{preview.updatedCount} Updated</StatusChip>
                {preview.conflictCount > 0 && (
                  <StatusChip tone="blocked">{preview.conflictCount} Custom Overrides</StatusChip>
                )}
              </div>
            </div>

            <div className="overflow-x-auto border border-line rounded-md">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-line text-2xs uppercase text-fg-secondary">
                  <tr>
                    <th className="py-2 px-3">Statutory Rule</th>
                    <th className="py-2 px-3">Before</th>
                    <th className="py-2 px-3">After</th>
                    <th className="py-2 px-3">Screens &amp; Reports Linked</th>
                    <th className="py-2 px-3">Override Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {preview.items.map((item) => (
                    <tr key={`${item.key}@${item.effectiveFrom}`}>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-fg">{item.label}</div>
                        <div className="text-2xs font-mono text-fg-muted">{item.key} · {item.legalReference}</div>
                      </td>
                      <td className="py-2 px-3 font-mono text-fg-secondary">{item.beforeValueRaw ?? '—'}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-accent">{item.afterValueRaw}</td>
                      <td className="py-2 px-3 text-fg-muted">{item.linkedTargets.join(', ') || 'All modules'}</td>
                      <td className="py-2 px-3">
                        {item.status === 'conflict_user_override' ? (
                          <label className="inline-flex items-center gap-1.5 text-warning font-medium cursor-pointer">
                            <input
                              type="checkbox"
                              checked={overwriteKeys.has(item.key)}
                              onChange={() => toggleOverwrite(item.key)}
                            />
                            <span>Overwrite my custom rate</span>
                          </label>
                        ) : (
                          <span className="text-fg-muted capitalize">{item.status}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPreview(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" disabled={busy} onClick={() => void handleConfirmApply()}>
                Backup &amp; Apply Update
              </Button>
            </div>
          </section>
        )}

        {/* Post-Apply Rule Compliance Scan */}
        {ruleAlerts.length > 0 && (
          <div className="p-3.5 rounded-lg border border-warning/40 bg-[var(--warning-soft)] space-y-1.5">
            <div className="font-semibold text-warning flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Data Check Against New Rule: {ruleAlerts.length} voucher(s) need attention</span>
            </div>
            <ul className="list-disc pl-5 text-fg space-y-0.5">
              {ruleAlerts.map((a, idx) => (
                <li key={idx}>
                  <strong>{a.voucherNumber}</strong> ({a.date}): {a.detail}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Installed Release History & One-Click Rollback */}
        <section className="bg-surface border border-line rounded-lg p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-fg">Installed Statutory Pack History</h3>
            {latestActiveRelease && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => void onRollbackRelease(latestActiveRelease.releaseId)}
              >
                Rollback v{latestActiveRelease.packVersion}
              </Button>
            )}
          </div>
          {releases.length === 0 ? (
            <p className="text-fg-muted">Using bundled statutory rules (v{currentVersion || '2026.04.1'}).</p>
          ) : (
            <div className="divide-y divide-line border border-line rounded-md">
              {releases.map((rel) => (
                <div key={rel.releaseId} className="px-3 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-success" />
                    <span className="font-semibold text-fg">Pack v{rel.packVersion}</span>
                    <span className="text-fg-muted">({rel.appliedCount} rules applied on {rel.appliedAt.slice(0, 10)})</span>
                  </div>
                  {rel.rolledBackAt && <StatusChip tone="cancelled">Rolled back</StatusChip>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
