// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { BackupRestoreView } from '../src/components/utilities/BackupRestoreView';
import { backupService } from '../src/services/backupService';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Test Co' },
    refreshData: vi.fn(async () => {})
  })
}));

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Round 5 Task 4: Backup & Restore scrollable root', () => {
  it('uses overflow-y-auto without flex-col and focuses the scrollable region on mount', async () => {
    vi.spyOn(backupService, 'getDefaultDir').mockResolvedValue('C:/Backups');
    vi.spyOn(backupService, 'listBackups').mockResolvedValue(
      Array.from({ length: 30 }, (_, i) => ({
        fileName: `backup_${i}.lekhabak`,
        filePath: `C:/Backups/backup_${i}.lekhabak`,
        sizeBytes: 1024,
        createdAt: '2026-03-31T10:00:00Z'
      })) as any
    );
    vi.spyOn(backupService, 'getAutoBackupStatus').mockResolvedValue(null as any);

    render(<BackupRestoreView />);
    const region = screen.getByRole('region', { name: 'Backup & Restore' });
    expect(region.className).toContain('overflow-y-auto');
    expect(region.className).not.toContain('flex-col');

    await waitFor(() => {
      expect(document.activeElement).toBe(region);
    });
  });
});
