// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { computeGstr3bDueDateIso } from '../src/components/gst/gstCockpitEngine';
import { GstBooksTieOutCard } from '../src/components/gst/GstBooksTieOutCard';

afterEach(() => {
  cleanup();
});

describe('Phase P7: GST Due Dates, Tie-Out 2B Pending Status & Rule 88C/88D labels', () => {
  it('computes GSTR-3B due date as 20th of the NEXT month (including March -> April & Dec -> Jan)', () => {
    expect(computeGstr3bDueDateIso('2026-03')).toBe('2026-04-20');
    expect(computeGstr3bDueDateIso('2026-04')).toBe('2026-05-20');
    expect(computeGstr3bDueDateIso('2026-12')).toBe('2027-01-20');
    expect(computeGstr3bDueDateIso('2026-01')).toBe('2026-02-20');
  });

  it('shows "Pending 2B import" instead of "OK" on Input Tax Credit when 2B is not imported', () => {
    const zeroRow = { label: 'Sales', booksPaise: 100000, gstrValuePaise: 100000, variancePaise: 0, breached: false };
    render(
      <GstBooksTieOutCard
        period="March 2026"
        is2bImported={false}
        formatPaise={(p) => `₹${(p / 100).toFixed(2)}`}
        result={{
          sales: zeroRow,
          outputGst: { ...zeroRow, label: 'Output GST Liability' },
          inwardRcm: { ...zeroRow, label: 'RCM Inward Supplies' },
          inputGst: { label: 'Input Tax Credit (ITC)', booksPaise: 16110700, gstrValuePaise: 0, variancePaise: 16110700, breached: false },
          rule88cBreach: true,
          rule88dBreach: false,
          gstr1Vs3bHardLockBreach: false,
          warnings: []
        }}
      />
    );

    expect(screen.getByText('Pending 2B import')).toBeTruthy();
    expect(screen.getByText(/Rule 88C \(GSTR-1 vs 3B\)/)).toBeTruthy();
  });
});
