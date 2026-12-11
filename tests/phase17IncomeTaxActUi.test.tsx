// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TaxCenterView } from '../src/components/tax/TaxCenterView';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Batra & Co.',
      entityType: 'PROPRIETORSHIP',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      gstin: ''
    },
    ledgers: [
      { id: 'led_tds_194c', name: 'TDS Payable - 194C', groupId: 'g1' },
      { id: 'led_party', name: 'Verma Builders', groupId: 'g2' }
    ],
    vouchers: [
      {
        id: 'v1',
        voucherNumber: 'PUR-001',
        voucherType: 'Purchase',
        date: '2026-05-10',
        partyName: 'Verma Builders',
        subtotalPaise: 5000000,
        entries: [
          { id: 'e1', ledgerId: 'led_party', ledgerName: 'Verma Builders', type: 'Cr', amountPaise: 4900000 },
          { id: 'e2', ledgerId: 'led_tds_194c', ledgerName: 'TDS Payable - 194C', type: 'Cr', amountPaise: 100000 }
        ]
      }
    ]
  })
}));

vi.mock('../src/services/taxService', () => ({
  taxService: {
    getTdsChallans: vi.fn(async () => []),
    recordTdsChallan: vi.fn(async () => ({})),
    getSectionMap: vi.fn(async () => [
      { id: 'sec_194c', old_ref: '194C', new_ref: 'Sec 393(1) [1023/1024]', topic: 'Contractor and Sub-contractor payments' },
      { id: 'sec_80g', old_ref: '80G', new_ref: 'Sec 133', topic: 'Deduction for Donations to Certain Funds & Trusts' }
    ])
  }
}));

afterEach(() => cleanup());

describe('Phase 17: Tax Center Dual Act Mode & Section Finder UI', () => {
  it('displays dual 1961/2025 sections and lets the user switch Act display modes and search Section Finder', async () => {
    render(<TaxCenterView />);

    await waitFor(() => {
      expect(screen.getByText('Sec 393(1) [1023/1024] (Sec 194C)')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /More Tax & Planning Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: '2025 Act' }));
    expect(screen.getByText(/Sec 403-405\b/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '1961 Act' }));
    expect(screen.getByText(/Sec 208-211\b/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Both Acts' }));
    expect(screen.getByText(/Sec 403-405 \(Sec 208-211\)/)).toBeTruthy();
    expect(screen.getByText(/Sec 33 \(Sec 32\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /1961 ↔ 2025 Section Finder/i }));
    expect(screen.getByText('Sec 133')).toBeTruthy();

    const searchBox = screen.getByLabelText('Search tax sections');
    fireEvent.change(searchBox, { target: { value: '133' } });
    expect(screen.getByText('80G')).toBeTruthy();
    expect(screen.queryByText('194C')).toBeNull();
  });
});
