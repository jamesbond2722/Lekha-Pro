// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { appAlert, appConfirm } from '../src/utils/appDialog';
import { AppDialogHost } from '../src/components/common/AppDialogHost';

describe('D7: AppDialogHost in-app alert & confirm modal', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders appAlert/appConfirm and supports keyboard Enter/Esc/Y/N', async () => {
    render(<AppDialogHost />);

    const alertPromise = appAlert('Balance mismatch', 'Validation');
    await waitFor(() => expect(screen.getByText('Balance mismatch')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /OK/i }));
    await expect(alertPromise).resolves.toBeUndefined();

    const confirmYes = appConfirm('Cancel voucher V-1?', 'Cancel Voucher');
    await waitFor(() => expect(screen.getByText('Cancel voucher V-1?')).toBeTruthy());
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'y' });
    await expect(confirmYes).resolves.toBe(true);

    const confirmNo = appConfirm('Delete ledger?', 'Delete Ledger');
    await waitFor(() => expect(screen.getByText('Delete ledger?')).toBeTruthy());
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    await expect(confirmNo).resolves.toBe(false);
  });
});
