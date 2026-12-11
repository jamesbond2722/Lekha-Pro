// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { WelcomeScreen } from '../src/components/onboarding/WelcomeScreen';
import { SwitchCompanyLoginModal } from '../src/components/modals/SwitchCompanyLoginModal';
import { NewCompanyWizard } from '../src/components/modals/NewCompanyWizard';

const mockSwitchCompany = vi.fn().mockResolvedValue(true);
const mockDeleteCompany = vi.fn().mockResolvedValue({ success: true });
const mockSetCompanyModalOpen = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    data: { companies: [] },
    activeCompany: null,
    isCompanyModalOpen: false,
    setIsCompanyModalOpen: mockSetCompanyModalOpen,
    isExitConfirmOpen: false,
    setIsExitConfirmOpen: vi.fn(),
    switchCompany: mockSwitchCompany,
    switchCompanyError: null,
    clearSwitchCompanyError: vi.fn(),
    deleteCompany: mockDeleteCompany,
    recentCompanies: [
      {
        id: 'Alpha_Traders.lekha',
        name: 'Alpha Traders',
        filePath: 'C:\\Users\\Owner\\Documents\\LekhaPro\\Companies\\Alpha_Traders.lekha',
        fileName: 'Alpha_Traders.lekha',
        gstin: '27AABCA1234F1Z5',
        state: 'Maharashtra',
        financialYearStart: '2026-04-01',
        financialYearEnd: '2027-03-31',
        readable: true,
        hasPassword: true,
        passwordHint: 'Office year',
        exists: true,
        lastOpenedAt: '2026-12-03T10:00:00.000Z'
      }
    ]
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useOptionalAuth: () => null
}));

afterEach(() => {
  cleanup();
  delete (window as any).lekhaDb;
  vi.clearAllMocks();
});

describe('Redrafted Start Hub, Delete Dialog, Lock Prompt & 2-Step New Company Wizard', () => {
  it('shows exact company folder path, lock badge, Show in Folder, and Recycle Bin delete with password', async () => {
    const showInFolder = vi.fn().mockResolvedValue({ success: true });
    (window as any).lekhaDb = {
      getCompanyLocations: vi.fn().mockResolvedValue({
        success: true,
        defaultDir: 'C:\\Users\\Owner\\Documents\\LekhaPro\\Companies',
        isCustom: false
      }),
      listCompanies: vi.fn().mockResolvedValue({ success: true, companies: [] }),
      showCompanyInFolder: showInFolder
    };

    render(<WelcomeScreen />);

    await waitFor(() => {
      expect(screen.getByText('C:\\Users\\Owner\\Documents\\LekhaPro\\Companies')).toBeTruthy();
    });
    expect(screen.getByText('Alpha Traders')).toBeTruthy();
    expect(screen.getByText('Password Protected')).toBeTruthy();
    expect(screen.getByText(/File: C:\\Users\\Owner\\Documents\\LekhaPro\\Companies\\Alpha_Traders\.lekha/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Show Alpha Traders in folder'));
    expect(showInFolder).toHaveBeenCalledWith('C:\\Users\\Owner\\Documents\\LekhaPro\\Companies\\Alpha_Traders.lekha');

    fireEvent.click(screen.getByLabelText('Delete Alpha Traders'));
    expect(screen.getByText('Delete or Remove Company')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Company password'), { target: { value: 'pass99' } });
    fireEvent.click(screen.getByRole('button', { name: 'Move to Recycle Bin' }));

    await waitFor(() => {
      expect(mockDeleteCompany).toHaveBeenCalledWith(
        'C:\\Users\\Owner\\Documents\\LekhaPro\\Companies\\Alpha_Traders.lekha',
        'trash',
        'pass99'
      );
    });
  });

  it('asks only for Company Password when authMode is company_password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <SwitchCompanyLoginModal
        pending={{
          filePath: 'C:\\Companies\\Secret.lekha',
          companyName: 'Secret Traders',
          authMode: 'company_password',
          passwordHint: 'GST suffix'
        }}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('Company Login Required')).toBeTruthy();
    expect(screen.getByText('Hint: GST suffix')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Enter username')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('Enter company password'), { target: { value: 'vault88' } });
    fireEvent.click(screen.getByRole('button', { name: /Open Secret Traders/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('', 'vault88'));
  });

  it('creates a company in 2 fast steps with chosen folder and password lock', async () => {
    const mockCreate = vi.fn().mockResolvedValue({
      success: true,
      filePath: 'D:\\Ledger\\Beta_Exports.lekha'
    });
    const mockOnSuccess = vi.fn().mockResolvedValue(undefined);

    (window as any).lekhaDb = {
      getEntityRegistry: vi.fn().mockResolvedValue({
        success: true,
        data: {
          PROPRIETORSHIP: { label: 'Proprietorship', status: 'available', partnerRecords: false, primaryFormat: 'ICAI_NON_CORP', baseGroups: 'a', templateGroups: 'b', entityTemplate: 'c' }
        }
      }),
      getCompanyLocations: vi.fn().mockResolvedValue({
        success: true,
        defaultDir: 'C:\\Users\\Owner\\Documents\\LekhaPro\\Companies'
      }),
      chooseCompanyFolder: vi.fn().mockResolvedValue({ success: true, folderPath: 'D:\\Ledger' }),
      createCompany: mockCreate,
      query: vi.fn().mockResolvedValue({ success: true, data: [] })
    };

    render(<NewCompanyWizard isOpen={true} onClose={vi.fn()} onSuccess={mockOnSuccess} />);

    fireEvent.change(screen.getByLabelText(/Company Legal Name/i), { target: { value: 'Beta Exports' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change Folder…' }));
    await waitFor(() => expect(screen.getByText('D:\\Ledger\\Beta_Exports.lekha')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Company Login' }));
    fireEvent.change(screen.getByPlaceholderText('e.g. admin'), { target: { value: 'beta_admin' } });
    fireEvent.change(screen.getByPlaceholderText('Set company password'), { target: { value: 'beta2026' } });
    fireEvent.change(screen.getByPlaceholderText('Re-enter password'), { target: { value: 'beta2026' } });

    fireEvent.click(screen.getByRole('button', { name: /Next \(Enter\)/i }));

    await waitFor(() => expect(screen.getByPlaceholderText('e.g. Ramesh Patel')).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText('e.g. Ramesh Patel'), { target: { value: 'Ramesh Patel' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Company/i }));

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          companyName: 'Beta Exports',
          saveFolder: 'D:\\Ledger',
          companyUsername: 'beta_admin',
          companyPassword: 'beta2026',
          proprietorName: 'Ramesh Patel'
        })
      );
      expect(mockOnSuccess).toHaveBeenCalledWith('D:\\Ledger\\Beta_Exports.lekha', false);
    });
  });

  it('asks for company-specific username & password in company_credentials mode', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <SwitchCompanyLoginModal
        pending={{
          filePath: 'C:\\Companies\\FirmTwo.lekha',
          companyName: 'Firm Two LLP',
          authMode: 'company_credentials',
          passwordHint: 'Partner code'
        }}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText(/Sign in with the username and password set inside "Firm Two LLP"/i)).toBeTruthy();
    expect(screen.getByText('Hint: Partner code')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Enter username'), { target: { value: 'firm2_owner' } });
    fireEvent.change(screen.getByPlaceholderText('Enter password'), { target: { value: 'firm2pass' } });
    fireEvent.click(screen.getByRole('button', { name: /Open Firm Two LLP/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('firm2_owner', 'firm2pass'));
  });

  it('opens Importer directly from Start Hub and supports Create & Import Old Data mode in Wizard', async () => {
    const mockCreate = vi.fn().mockResolvedValue({ success: true, filePath: 'C:\\Companies\\Migrate_Co.lekha' });
    const mockOnSuccess = vi.fn().mockResolvedValue(undefined);
    const mockSwitch = vi.fn();

    (window as any).lekhaDb = {
      getEntityRegistry: vi.fn().mockResolvedValue({
        success: true,
        data: {
          PROPRIETORSHIP: { label: 'Proprietorship', status: 'available', partnerRecords: false, primaryFormat: 'ICAI_NON_CORP', baseGroups: 'a', templateGroups: 'b', entityTemplate: 'c' }
        }
      }),
      getCompanyLocations: vi.fn().mockResolvedValue({ success: true, defaultDir: 'C:\\Companies' }),
      listCompanies: vi.fn().mockResolvedValue({ success: true, companies: [] }),
      createCompany: mockCreate,
      query: vi.fn().mockResolvedValue({ success: true, data: [] })
    };

    const { unmount } = render(<WelcomeScreen />);
    expect(screen.getByAltText('LekhaPro')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Import from Other Software/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/New Company Name \(to create on import\)/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Back to Start/i })).toBeTruthy();
    });
    unmount();

    render(<NewCompanyWizard isOpen={true} onClose={vi.fn()} onSuccess={mockOnSuccess} onSwitchToImport={mockSwitch} />);
    fireEvent.click(screen.getByRole('button', { name: /Import Excel, Live Port 9000, or XML Backup/i }));
    expect(mockSwitch).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText(/Company Legal Name/i), { target: { value: 'Migrate Co' } });
    fireEvent.click(screen.getByRole('button', { name: /Next \(Enter\)/i }));
    await waitFor(() => expect(screen.getByPlaceholderText('e.g. Ramesh Patel')).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText('e.g. Ramesh Patel'), { target: { value: 'Ramesh Patel' } });
    fireEvent.click(screen.getByRole('button', { name: /Create & Import Old Data Now/i }));
    fireEvent.click(screen.getByRole('button', { name: /Create Company/i }));

    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith('C:\\Companies\\Migrate_Co.lekha', true);
    });
  });
});
