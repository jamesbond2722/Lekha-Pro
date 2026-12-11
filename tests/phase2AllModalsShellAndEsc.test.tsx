// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import { SaveViewModal } from '../src/components/reports/SaveViewModal';
import { GlossaryModal } from '../src/components/modals/GlossaryModal';
import { AppearanceModal } from '../src/components/modals/AppearanceModal';
import { DeleteCompanyModal } from '../src/components/modals/DeleteCompanyModal';
import { VoucherSavedPrompt } from '../src/components/vouchers/VoucherSavedPrompt';
import { OutstandingReminderModal } from '../src/components/reports/OutstandingReminderModal';
import { ChequeBookModal } from '../src/components/banking/ChequeBookAndPrintModals';
import { ChequeBounceModal } from '../src/components/banking/ChequeBounceAndAdviceModals';
import { RegisterBatchModal } from '../src/components/inventory/BatchExpiryAndSerialModal';
import { TrialBalanceDiffModal } from '../src/components/reports/TrialBalanceDiffModal';
import { MultiFilterModal } from '../src/components/reports/MultiFilterModal';
import { BackendError } from '../src/components/common/BackendError';
import { EMPTY_MULTI_FILTER } from '../src/shared/reportMultiFilter';
import { useShortcut } from '../src/shortcuts/useShortcut';
import { _resetModalStackForTests, hasOpenModal, topModal } from '../src/shortcuts/modalStack';

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTsx(full, out);
    else if (entry.isFile() && entry.name.endsWith('.tsx')) out.push(full);
  }
  return out;
}

const BackgroundKeySpy: React.FC<{ onLeak: () => void }> = ({ onLeak }) => {
  useShortcut('voucher_sales', onLeak);
  useShortcut('tab_jump_1_9', onLeak);
  return <button type="button">Background Trigger</button>;
};

describe('Phase 2: All overlays use ModalShell with focus trap, Esc close & key isolation', () => {
  beforeEach(() => {
    _resetModalStackForTests();
  });

  afterEach(() => {
    cleanup();
    _resetModalStackForTests();
  });

  it('has ZERO fixed inset-0 overlays outside ModalShell.tsx across src/', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const allowed = path.normalize('src/components/common/ModalShell.tsx');
    const offenders = walkTsx(srcRoot)
      .map((f) => path.normalize(path.relative(process.cwd(), f)))
      .filter((rel) => rel !== allowed)
      .filter((rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8').includes('fixed inset-0'));

    expect(offenders).toEqual([]);
  });

  const modalCases: Array<{
    name: string;
    renderModal: (onDismiss: () => void) => React.ReactNode;
  }> = [
    {
      name: 'SaveViewModal',
      renderModal: (onDismiss) => <SaveViewModal isOpen={true} onClose={onDismiss} onSave={vi.fn()} />,
    },
    {
      name: 'GlossaryModal',
      renderModal: (onDismiss) => <GlossaryModal isOpen={true} onClose={onDismiss} />,
    },
    {
      name: 'AppearanceModal',
      renderModal: (onDismiss) => <AppearanceModal isOpen={true} onClose={onDismiss} />,
    },
    {
      name: 'DeleteCompanyModal',
      renderModal: (onDismiss) => (
        <DeleteCompanyModal
          target={{ name: 'Demo Traders', filePath: 'C:/tmp/demo.lekha', exists: true }}
          onCancel={onDismiss}
          onConfirm={vi.fn(async () => ({ success: true }))}
        />
      ),
    },
    {
      name: 'VoucherSavedPrompt',
      renderModal: (onDismiss) => (
        <VoucherSavedPrompt
          isOpen={true}
          voucherType="Sales"
          voucherNumber="S-001"
          onNewVoucher={vi.fn()}
          onClose={onDismiss}
        />
      ),
    },
    {
      name: 'OutstandingReminderModal',
      renderModal: (onDismiss) => (
        <OutstandingReminderModal
          asOnDate="2026-04-01"
          candidates={[{ partyName: 'Ramesh Traders', amountDuePaise: 50000 }]}
          onClose={onDismiss}
        />
      ),
    },
    {
      name: 'ChequeBookModal',
      renderModal: (onDismiss) => (
        <ChequeBookModal bankName="HDFC Bank" onClose={onDismiss} onSave={vi.fn(async () => {})} />
      ),
    },
    {
      name: 'ChequeBounceModal',
      renderModal: (onDismiss) => (
        <ChequeBounceModal
          cheque={{
            id: 'c1',
            chequeNo: '000101',
            bankName: 'HDFC Bank',
            payee: 'Vendor A',
            date: '2026-04-01',
            amountPaise: 10000,
            status: 'ISSUED',
          }}
          ledgers={[{ id: 'l1', name: 'Bank Charges' }]}
          onClose={onDismiss}
          onConfirm={vi.fn(async () => {})}
        />
      ),
    },
    {
      name: 'RegisterBatchModal',
      renderModal: (onDismiss) => (
        <RegisterBatchModal
          stockItems={[{ id: 's1', name: 'Rice 25kg' }]}
          onClose={onDismiss}
          onSaved={vi.fn(async () => {})}
          onError={vi.fn()}
        />
      ),
    },
    {
      name: 'TrialBalanceDiffModal',
      renderModal: (onDismiss) => (
        <TrialBalanceDiffModal
          isOpen={true}
          onClose={onDismiss}
          diagnostics={{
            openingDrPaise: 10000,
            openingCrPaise: 10000,
            stockItemsOpeningPaise: 0,
            stockLedgerOpeningPaise: 0,
            suspenseLedgerCount: 0,
            unbalancedVouchers: [],
            voucherDateSummary: { minDate: null, maxDate: null, totalVouchers: 0 },
            causes: [],
          }}
        />
      ),
    },
    {
      name: 'MultiFilterModal',
      renderModal: (onDismiss) => (
        <MultiFilterModal
          isOpen={true}
          spec={EMPTY_MULTI_FILTER}
          onApply={vi.fn()}
          onClose={onDismiss}
        />
      ),
    },
    {
      name: 'BackendError',
      renderModal: (onDismiss) => <BackendError errorMessage="SQLite locked" onRetry={onDismiss} />,
    },
  ];

  it.each(modalCases)('$name opens with focus inside, traps Tab, blocks background keys, and closes on Esc', ({ renderModal }) => {
    const onDismiss = vi.fn();
    const onLeak = vi.fn();

    render(
      <LanguageProvider>
        <BackgroundKeySpy onLeak={onLeak} />
        {renderModal(onDismiss)}
      </LanguageProvider>
    );

    const dialog = topModal();
    expect(dialog).not.toBeNull();
    expect(hasOpenModal()).toBe(true);
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.contains(document.activeElement)).toBe(true);

    // Tab 10x stays strictly inside modal
    for (let i = 0; i < 10; i++) {
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Tab' });
      expect(dialog?.contains(document.activeElement)).toBe(true);
    }

    // Background shortcuts must not leak
    fireEvent.keyDown(window, { key: 'F8' });
    fireEvent.keyDown(window, { key: '1', altKey: true });
    expect(onLeak).not.toHaveBeenCalled();

    // Esc dismisses cleanly
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
