// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TrustSchoolView } from '../src/components/institution/TrustSchoolView';
import { institutionService } from '../src/services/institutionService';
import { isViewEnabled } from '../src/config/releaseScope';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Vidya Niketan Trust' },
    currentDate: '2026-05-15'
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 20 UI: School / Trust DCB, Funds & Sec 133 Donations', () => {
  it('enables institution view in releaseScope', () => {
    expect(isViewEnabled('institution')).toBe(true);
  });

  it('loads SQLite DCB classes, collects fee, records Sec 133 donation & manages funds', async () => {
    vi.spyOn(institutionService, 'getDcb').mockResolvedValue({
      classes: [{ className: 'Grade 8', studentCount: 1, totalDemandPaise: 4000000, totalCollectedPaise: 1000000, totalBalancePaise: 3000000 }],
      students: [{ id: 's1', admissionNo: 'ADM-1', name: 'Asha Rao', className: 'Grade 8', demandPaise: 4000000, concessionPaise: 0, collectedPaise: 1000000, balancePaise: 3000000 }]
    });
    vi.spyOn(institutionService, 'listFunds').mockResolvedValue([
      { id: 'f1', name: 'Library Fund', fundType: 'EARMARKED', openingBalancePaise: 1000000, receivedPaise: 0, utilizedPaise: 0, closingBalancePaise: 1000000 }
    ]);
    vi.spyOn(institutionService, 'listDonations').mockResolvedValue([]);
    const collectSpy = vi.spyOn(institutionService, 'collectFee').mockResolvedValue({
      receiptNo: 'FEE-0001',
      student: { id: 's1', admissionNo: 'ADM-1', name: 'Asha Rao', className: 'Grade 8', demandPaise: 4000000, concessionPaise: 0, collectedPaise: 4000000, balancePaise: 0 }
    });
    const donSpy = vi.spyOn(institutionService, 'recordDonation').mockResolvedValue({
      id: 'd1', receiptNo: 'DON-0001', donationDate: '2026-05-15', donorName: 'Rao Trust', donorPan: 'ABCDE1234F',
      donorAddress: null, sectionCode: 'Sec 133 (80G)', fundId: 'f1', fundName: 'Library Fund',
      paymentMode: 'Bank Transfer / UPI', amountPaise: 1000000, form10bdReported: false
    });
    const fundSpy = vi.spyOn(institutionService, 'saveFund').mockResolvedValue({
      id: 'f2', name: 'Corpus Reserve', fundType: 'CORPUS', openingBalancePaise: 5000000, receivedPaise: 0, utilizedPaise: 0, closingBalancePaise: 5000000
    });

    render(<TrustSchoolView />);

    await waitFor(() => expect(screen.getByText('Grade 8')).toBeTruthy());
    fireEvent.click(screen.getByText('Grade 8'));
    await waitFor(() => expect(screen.getByText('Asha Rao')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Collect Fee' }));
    fireEvent.click(screen.getByRole('button', { name: 'Post Fee Receipt' }));
    await waitFor(() => expect(collectSpy).toHaveBeenCalledWith(expect.objectContaining({ studentId: 's1', amountPaise: 3000000 })));

    fireEvent.click(screen.getByRole('button', { name: 'Sec 133 / 80G Donations' }));
    fireEvent.change(screen.getByLabelText('Donor name'), { target: { value: 'Rao Trust' } });
    fireEvent.change(screen.getByLabelText('Donor PAN'), { target: { value: 'abcde1234f' } });
    fireEvent.change(screen.getByLabelText('Donation amount rupees'), { target: { value: '10000' } });
    fireEvent.click(screen.getByRole('button', { name: /Issue Sec 133 \/ 80G Receipt/i }));
    await waitFor(() => expect(donSpy).toHaveBeenCalledWith(expect.objectContaining({ donorName: 'Rao Trust', amountPaise: 1000000 })));

    fireEvent.click(screen.getByRole('button', { name: 'Fund & Grant Accounting' }));
    fireEvent.change(screen.getByLabelText('Fund name'), { target: { value: 'Corpus Reserve' } });
    fireEvent.change(screen.getByLabelText('Fund opening rupees'), { target: { value: '50000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Fund' }));
    await waitFor(() => expect(fundSpy).toHaveBeenCalledWith(expect.objectContaining({ name: 'Corpus Reserve', openingBalancePaise: 5000000 })));
  });
});
