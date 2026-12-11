// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DashboardView } from '../src/components/dashboard/DashboardView';

let mockCompany = {
  id: 'c1',
  name: 'Sharma Traders',
  entityType: 'PROPRIETORSHIP',
  financialYearStart: '2026-04-01',
  financialYearEnd: '2027-03-31',
  gstin: ''
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: mockCompany,
    vouchers: [],
    stockItems: [],
    ledgers: [],
    currentDate: '2026-05-15',
    openVoucherModal: vi.fn(),
    openTab: vi.fn(),
    setIsShortcutsModalOpen: vi.fn()
  })
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({
    registry: {
      PROPRIETORSHIP: { label: 'Proprietorship' }
    }
  })
}));

afterEach(() => {
  cleanup();
});

describe('U4: Home screen layout and honest empty states', () => {
  it('shows honest empty states and hides GSTIN when the company has none', () => {
    mockCompany = {
      id: 'c1',
      name: 'Sharma Traders',
      entityType: 'PROPRIETORSHIP',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      gstin: ''
    };
    render(<DashboardView />);

    expect(screen.getByText('Sharma Traders')).toBeTruthy();
    expect(screen.getByText('Proprietorship')).toBeTruthy();
    expect(screen.getByText('FY 2026-27')).toBeTruthy();
    expect(screen.queryByText(/GSTIN:/)).toBeNull();
    expect(screen.queryByText(/27AABCA1234F1Z5/)).toBeNull();

    expect(screen.getAllByText(/No entries yet/i).length).toBeGreaterThan(0);
    expect(screen.getByText('No stock items yet.')).toBeTruthy();
    expect(screen.queryByText(/All accounts settled/i)).toBeNull();
    expect(screen.queryByText(/Excess ITC available/i)).toBeNull();
  });

  it('shows GSTIN when the company has one and renders unique F8 hotkey', () => {
    mockCompany = {
      id: 'c1',
      name: 'Sharma Traders',
      entityType: 'PROPRIETORSHIP',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      gstin: '27ABCDE1234F1Z5'
    };
    render(<DashboardView />);

    expect(screen.getByText('27ABCDE1234F1Z5')).toBeTruthy();
    expect(screen.getAllByText('F8')).toHaveLength(1);
  });
});
