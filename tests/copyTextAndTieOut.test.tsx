// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { copyText } from '../src/utils/copyText';
import { GstBooksTieOutCard } from '../src/components/gst/GstBooksTieOutCard';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekha;
});

describe('Phase P1: copyText utility & GstBooksTieOutCard encoding', () => {
  it('uses Electron lekha.copyText IPC when available', async () => {
    const mockCopy = vi.fn().mockResolvedValue({ ok: true });
    (window as any).lekha = { copyText: mockCopy };
    const res = await copyText('hello lekha');
    expect(res.ok).toBe(true);
    expect(mockCopy).toHaveBeenCalledWith('hello lekha');
  });

  it('renders middot character instead of literal \u00B7 in GstBooksTieOutCard', () => {
    const dummyRow = { label: 'Sales', booksPaise: 0, gstrValuePaise: 0, variancePaise: 0, breached: false };
    render(
      <GstBooksTieOutCard
        period="2026-03"
        formatPaise={() => '₹0.00'}
        result={{
          sales: dummyRow,
          outputGst: dummyRow,
          inwardRcm: dummyRow,
          inputGst: dummyRow,
          rule88cBreach: true,
          rule88dBreach: true,
          gstr1Vs3bHardLockBreach: false,
          warnings: []
        } as any}
      />
    );
    expect(screen.queryByText(/\\u00B7/)).toBeNull();
    expect(screen.getByText(/Books ↔ GST Tie-Out · 2026-03/)).toBeTruthy();
  });
});
