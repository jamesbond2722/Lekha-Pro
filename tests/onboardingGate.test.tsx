// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { shouldShowOnboardingGate } from '../src/components/onboarding/useOnboarding';
import { PostImportOnboardingCard } from '../src/components/utilities/PostImportOnboardingCard';

const updatePluginSettingsMock = vi.fn(async () => {});
const saveCompanyMock = vi.fn(async () => {});

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Test Co', entityType: 'PROPRIETORSHIP', tradeName: 'Test Co', address: 'MG Road', state: 'Karnataka' },
    pluginSettings: { gstStatus: 'unregistered', turnoverBand: 'below_1cr', onboardingStatus: 'pending' },
    updatePluginSettings: updatePluginSettingsMock,
    saveCompany: saveCompanyMock
  })
}));

vi.mock('../src/context/ReportConfigContext', () => ({
  useReportConfig: () => ({ updateSection: vi.fn() })
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({
    registry: {
      PROPRIETORSHIP: { id: 'PROPRIETORSHIP', label: 'Proprietorship' },
      PARTNERSHIP: { id: 'PARTNERSHIP', label: 'Partnership Firm' }
    }
  })
}));

afterEach(() => {
  cleanup();
  updatePluginSettingsMock.mockClear();
  saveCompanyMock.mockClear();
});

describe('Round 6 Task 2: Onboarding gate & form', () => {
  it('opens when pending or incomplete, stays closed when done/skipped or another modal is open', () => {
    const completeCo: any = { id: 'c1', tradeName: 'A', address: 'B', state: 'KA' };
    const incompleteCo: any = { id: 'c1', tradeName: '', address: '', state: '' };

    expect(shouldShowOnboardingGate({ hasCompany: true, anyModalOpen: false, activeCompany: completeCo, pluginSettings: { onboardingStatus: 'pending' } })).toBe(true);
    expect(shouldShowOnboardingGate({ hasCompany: true, anyModalOpen: true, activeCompany: completeCo, pluginSettings: { onboardingStatus: 'pending' } })).toBe(false);
    expect(shouldShowOnboardingGate({ hasCompany: true, anyModalOpen: false, activeCompany: completeCo, pluginSettings: { onboardingStatus: 'done', gstStatus: 'regular', turnoverBand: 'below_1cr' } })).toBe(false);
    expect(shouldShowOnboardingGate({ hasCompany: true, anyModalOpen: false, activeCompany: incompleteCo, pluginSettings: { onboardingStatus: 'skipped' } })).toBe(false);
    expect(shouldShowOnboardingGate({ hasCompany: true, anyModalOpen: false, activeCompany: incompleteCo, pluginSettings: {} })).toBe(true);
  });

  it('saves taxAuditPrevYear and marks onboarding done, and Skip marks skipped', async () => {
    const onComplete = vi.fn();
    render(<PostImportOnboardingCard onComplete={onComplete} />);

    fireEvent.change(screen.getByLabelText('Tax Audit Previous Year'), { target: { value: 'yes' } });
    fireEvent.click(screen.getByText('Save & Open Books'));

    await vi.waitFor(() => {
      expect(updatePluginSettingsMock).toHaveBeenCalledWith(
        expect.objectContaining({ taxAuditPrevYear: true, onboardingStatus: 'done' })
      );
    });

    fireEvent.click(screen.getByText('Skip for Now'));
    await vi.waitFor(() => {
      expect(updatePluginSettingsMock).toHaveBeenCalledWith({ onboardingStatus: 'skipped' });
    });
  });
});
