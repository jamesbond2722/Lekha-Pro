// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SystemCheckView } from '../src/components/utilities/SystemCheckView';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';

describe('Phase 9 Release Readiness: Shortcuts Conflict Audit & Live System Check', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => {
    delete (window as any).lekhaDb;
    cleanup();
  });

  it('has zero keyboard shortcut conflicts across all scopes', () => {
    expect(detectShortcutConflicts()).toEqual([]);
  });

  it('SystemCheckView reports live SQLite, Balance Sheet, Audit Hash Chain, and GST Health status', async () => {
    (window as any).lekhaDb = {
      diagnostics: vi.fn().mockResolvedValue({
        success: true,
        appVersion: '1.0.0',
        electronVersion: '37.10.3',
        nodeVersion: '22.21.1',
        platform: 'win32',
        dbOpen: true,
        schemaVersion: 25,
        migrationsCount: 25,
        userDataPath: 'C:\\LekhaPro'
      }),
      reports: {
        trialBalance: vi.fn().mockResolvedValue({ success: true, data: {} }),
        balanceSheet: vi.fn().mockResolvedValue({ success: true, data: { isBalanced: true } })
      },
      query: vi.fn().mockImplementation(async (name: string) => {
        if (name === 'editLog:verifyChain') return { isValid: true };
        if (name === 'gst:healthCheck') return { scorePercent: 95, errorCount: 0 };
        return null;
      })
    };

    render(<SystemCheckView />);
    expect(await screen.findByText('SQLite Connected')).toBeTruthy();
    expect(await screen.findByText('Balanced')).toBeTruthy();
    expect(await screen.findByText('Untampered')).toBeTruthy();
    expect(await screen.findByText(/Score 95%/i)).toBeTruthy();
    expect(screen.getByText('0 Conflicts')).toBeTruthy();
  });
});
