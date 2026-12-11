// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  BackupSafetyLight,
  evaluateBackupSafety,
  extractLastBackupIso
} from '../src/components/layout/BackupSafetyLight';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

describe('Phase P0: BackupSafetyLight status bar one-click backup', () => {
  it('unwraps both wrapped IPC { success, data } and direct shapes', () => {
    expect(extractLastBackupIso({ success: true, data: { lastBackupAt: '2026-04-01T10:00:00.000Z' } }))
      .toBe('2026-04-01T10:00:00.000Z');
    expect(extractLastBackupIso({ lastBackupAt: '2026-04-01T10:00:00.000Z' }))
      .toBe('2026-04-01T10:00:00.000Z');
    expect(extractLastBackupIso({ success: false, error: 'boom' })).toBeNull();
  });

  it('formats today backups as "Backed up <time>"', () => {
    const now = Date.now();
    const res = evaluateBackupSafety(new Date(now - 60_000).toISOString(), now);
    expect(res.level).toBe('green');
    expect(res.label).toMatch(/^Backed up /);
  });

  it('creates a backup immediately when clicking "No backup yet" and updates label', async () => {
    const createdIso = new Date().toISOString();
    const mockCreate = vi.fn().mockResolvedValue({
      success: true,
      data: { manifest: { createdAt: createdIso } }
    });
    const mockGetStatus = vi.fn().mockResolvedValue({
      success: true,
      data: { lastBackupAt: null }
    });
    const mockOpen = vi.fn();

    (window as any).lekhaDb = {
      backup: {
        getStatus: mockGetStatus,
        create: mockCreate
      }
    };

    render(
      <BackupSafetyLight
        companyFilePath="C:\Lekha\Demo.lekha"
        companyName="Demo Traders"
        onOpenBackupScreen={mockOpen}
      />
    );

    const btn = await screen.findByRole('button', { name: /No backup yet/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith({
        companyFilePath: 'C:\Lekha\Demo.lekha',
        destinationDir: 'default',
        companyName: 'Demo Traders'
      });
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Backed up /i })).toBeTruthy();
    });
    expect(mockOpen).not.toHaveBeenCalled();
  });
});
