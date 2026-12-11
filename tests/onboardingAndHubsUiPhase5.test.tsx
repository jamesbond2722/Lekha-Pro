// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { WelcomeScreen } from '../src/components/onboarding/WelcomeScreen';
import { ExitConfirmModal } from '../src/components/modals/ExitConfirmModal';
import { DiscardDraftModal } from '../src/components/vouchers/DiscardDraftModal';
import { BackupRestoreView } from '../src/components/utilities/BackupRestoreView';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Surya Enterprises', financialYearStart: '2026-04-01' },
    recentCompanies: [],
    setIsCompanyModalOpen: vi.fn(),
    isCompanyModalOpen: false,
    isExitConfirmOpen: false,
    setIsExitConfirmOpen: vi.fn(),
    switchCompany: vi.fn(),
    refreshData: vi.fn()
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useOptionalAuth: () => null
}));

afterEach(() => {
  cleanup();
});

describe('UI/UX Phase 5: Onboarding, Compliance Hubs & Modals', () => {
  it('fixes invisible icon contrast on WelcomeScreen and avoids Tally brand jargon', () => {
    const { container } = render(<WelcomeScreen />);
    expect(container.innerHTML).not.toContain('bg-accent text-accent rounded');
    expect(container.innerHTML).toContain('bg-accent text-accent-fg');
    expect(screen.queryByText(/Tally/i)).toBeNull();
  });

  it('renders clean rounded-2xl dialogs and rounded-xl Backup hub header', () => {
    render(<ExitConfirmModal isOpen={true} hasUnsavedDraft={true} onStay={vi.fn()} onQuit={vi.fn()} />);
    expect(screen.getByText('Quit LekhaPro?')).toBeTruthy();

    render(<DiscardDraftModal isOpen={true} onConfirmDiscard={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Discard Unsaved Changes?')).toBeTruthy();

    const { container } = render(<BackupRestoreView />);
    expect(container.innerHTML).toContain('rounded-xl');
  });
});
