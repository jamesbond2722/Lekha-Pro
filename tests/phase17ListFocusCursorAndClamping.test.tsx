// @vitest-environment jsdom
import React, { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GatewayMenu } from '../src/components/layout/GatewayMenu';
import { KeyboardList } from '../src/components/common/KeyboardList';
import { MasterTypeChooser } from '../src/components/masters/MasterTypeChooser';
import { useConfigKeyNavigation } from '../src/hooks/useConfigKeyNavigation';
import { LanguageProvider } from '../src/i18n/LanguageContext';

const mockAppState = {
  activeView: 'daybook' as const,
  activeCompany: { id: 'co_p17', name: 'Test Co', entityType: 'PROPRIETORSHIP' },
  setActiveView: vi.fn(),
  openTab: vi.fn(),
  openVoucherModal: vi.fn(),
  openMasterModal: vi.fn(),
  closeMasterModal: vi.fn()
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState
}));

vi.mock('../src/hooks/useFeature', () => ({
  useFeature: () => true
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({ registry: null })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const DualListHarness: React.FC = () => {
  const [selA, setSelA] = useState(0);
  const [selB, setSelB] = useState(0);
  return (
    <div>
      <KeyboardList
        items={['A1', 'A2', 'A3']}
        selectedIndex={selA}
        onSelectIndex={setSelA}
        renderItem={(it, _i, isSel) => (
          <button type="button" data-list="A" data-sel={isSel ? '1' : '0'}>
            {it}
          </button>
        )}
      />
      <KeyboardList
        items={['B1', 'B2', 'B3']}
        selectedIndex={selB}
        onSelectIndex={setSelB}
        renderItem={(it, _i, isSel) => (
          <button type="button" data-list="B" data-sel={isSel ? '1' : '0'}>
            {it}
          </button>
        )}
      />
    </div>
  );
};

const ConfigWalkHarness: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { handleKeyDown } = useConfigKeyNavigation({
    containerRef,
    enabled: true,
    autoFocusFirst: false
  });
  return (
    <div ref={containerRef} onKeyDown={handleKeyDown}>
      <button type="button" role="switch" aria-checked="true">Option One</button>
      <button type="button" role="switch" aria-checked="false">Option Two</button>
      <button type="button" data-config-action="true">Done</button>
    </div>
  );
};

describe('Phase 17: Single Gateway cursor, focused-list arrow ownership & no-wrap clamping', () => {
  it('M1: GatewayMenu moves a single bg-accent cursor cleanly without a competing active pill', () => {
    const { container } = render(
      <LanguageProvider>
        <GatewayMenu />
      </LanguageProvider>
    );

    const getSelectedButtons = () => container.querySelectorAll('button[data-selected="true"]');
    expect(getSelectedButtons()).toHaveLength(1);
    expect(getSelectedButtons()[0].textContent).toContain('Create Master');

    const dayBookBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Day Book')
    )!;
    expect(dayBookBtn.className).not.toContain('bg-accent-soft');
    expect(dayBookBtn.className).toContain('border-l-2');

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(getSelectedButtons()).toHaveLength(1);
    expect(getSelectedButtons()[0].textContent).toContain('Alter Masters');
  });

  it('M2: ArrowDown only moves the focused list (or first list when none is focused)', () => {
    const { container } = render(<DualListHarness />);

    const aButtons = () => Array.from(container.querySelectorAll('button[data-list="A"]'));
    const bButtons = () => Array.from(container.querySelectorAll('button[data-list="B"]'));

    expect(aButtons()[0].getAttribute('data-sel')).toBe('1');
    expect(bButtons()[0].getAttribute('data-sel')).toBe('1');

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(aButtons()[1].getAttribute('data-sel')).toBe('1');
    expect(bButtons()[0].getAttribute('data-sel')).toBe('1');
    expect(bButtons()[1].getAttribute('data-sel')).toBe('0');

    bButtons()[0].focus();
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(aButtons()[1].getAttribute('data-sel')).toBe('1');
    expect(bButtons()[1].getAttribute('data-sel')).toBe('1');
  });

  it('M3: clamps ArrowUp and ArrowDown at ends in F12 config walk and MasterTypeChooser', () => {
    render(<ConfigWalkHarness />);
    const opt1 = screen.getByRole('switch', { name: 'Option One' });
    const opt2 = screen.getByRole('switch', { name: 'Option Two' });
    const done = screen.getByRole('button', { name: 'Done' });

    opt1.focus();
    fireEvent.keyDown(opt1, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(opt1);

    fireEvent.keyDown(opt1, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(opt2);

    fireEvent.keyDown(opt2, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(done);

    fireEvent.keyDown(done, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(done);

    cleanup();

    render(
      <LanguageProvider>
        <MasterTypeChooser onSelect={vi.fn()} />
      </LanguageProvider>
    );
    const input = screen.getByLabelText('Filter master types');
    const getButtons = () =>
      Array.from(document.querySelectorAll('button')).filter((b) =>
        b.className.includes('w-full text-left')
      );

    expect(getButtons()[0].className).toContain('bg-accent ');
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(getButtons()[0].className).toContain('bg-accent ');

    const count = getButtons().length;
    for (let i = 0; i < count + 3; i += 1) {
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    }
    expect(getButtons()[count - 1].className).toContain('bg-accent ');
  });
});
