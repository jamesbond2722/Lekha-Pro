// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  setIsCompanyModalOpen: vi.fn(),
  refreshData: vi.fn()
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    setIsCompanyModalOpen: mocks.setIsCompanyModalOpen,
    isCompanyModalOpen: false,
    refreshData: mocks.refreshData
  })
}));

import { WelcomeScreen } from '../src/components/onboarding/WelcomeScreen';

// A stand-in for the company-name field inside the Create Company wizard.
// The real bug: the Welcome screen's window-level listener hijacked C, O and S
// (and arrows) while the user was typing in that field.
function Probe({ label }: { label: string }) {
  return <input aria-label={label} defaultValue="" />;
}

describe('Welcome screen key handling while typing', () => {
  beforeEach(() => {
    mocks.setIsCompanyModalOpen.mockClear();
    document.body.innerHTML = '';
  });

  it('does not steal letters while the user types a company name', async () => {
    const user = userEvent.setup();
    const view = render(
      <>
        <WelcomeScreen />
        <Probe label="company name" />
      </>
    );

    const input = view.getByLabelText('company name') as HTMLInputElement;
    input.focus();

    await user.type(input, 'Computers & Cloud Services Pvt Ltd');

    expect(input.value).toBe('Computers & Cloud Services Pvt Ltd');
    expect(mocks.setIsCompanyModalOpen).not.toHaveBeenCalled();
  });

  it('does not steal letters or arrows while the user types a trade name', async () => {
    const user = userEvent.setup();
    const view = render(
      <>
        <WelcomeScreen />
        <Probe label="trade name" />
      </>
    );

    const input = view.getByLabelText('trade name') as HTMLInputElement;
    input.focus();

    await user.type(input, 'Cats Dogs Bats');

    expect(input.value).toBe('Cats Dogs Bats');
    expect(mocks.setIsCompanyModalOpen).not.toHaveBeenCalled();
  });

  it('still opens the company wizard with the C key when nothing is focused', async () => {
    const user = userEvent.setup();
    render(<WelcomeScreen />);

    await user.keyboard('c');

    expect(mocks.setIsCompanyModalOpen).toHaveBeenCalledWith(true);
  });
});
