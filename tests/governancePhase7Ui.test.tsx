// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LockDateModal } from '../src/components/modals/LockDateModal';
import { EditLogView } from '../src/components/audit/EditLogView';
import { BackupRestoreView } from '../src/components/utilities/BackupRestoreView';
import * as lockDateService from '../src/services/lockDateService';
import * as editLogService from '../src/services/editLogService';
import * as tallyXml from '../src/services/tallyXml';
import { backupService } from '../src/services/backupService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'Governance Traders' },
      setActiveView: vi.fn(),
      refreshData: vi.fn().mockResolvedValue(undefined)
    })
  };
});

describe('Phase 7 UI: Voucher-Type Locks, Edit Log Export & Honest Backup Status', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('adds and clears per-voucher-type locks inside LockDateModal', async () => {
    vi.spyOn(lockDateService, 'fetchLockSettings').mockResolvedValue({
      books_locked_till: null,
      hasPassword: false,
      voucherTypeLocks: [{ voucher_type_id: 'Purchase', locked_till: '2026-04-15' }]
    });
    vi.spyOn(lockDateService, 'fetchLockOverrideLogs').mockResolvedValue([]);
    const vtSpy = vi.spyOn(lockDateService, 'saveVoucherTypeLock').mockResolvedValue(true);

    render(<LockDateModal isOpen={true} onClose={vi.fn()} />);
    expect(await screen.findByText(/Per-Voucher-Type Cutoff Locks/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Voucher Type Lock Date'), { target: { value: '2026-04-30' } });
    fireEvent.click(screen.getByRole('button', { name: /Lock Type/i }));
    expect(await screen.findByText(/Sales vouchers locked till 2026-04-30/i)).toBeTruthy();
    expect(vtSpy).toHaveBeenCalledWith({ voucherTypeId: 'Sales', lockedTill: '2026-04-30' });

    fireEvent.click(screen.getByTitle('Unlock Purchase'));
    expect(await screen.findByText(/Removed lock for Purchase/i)).toBeTruthy();
    expect(vtSpy).toHaveBeenCalledWith({ voucherTypeId: 'Purchase', lockedTill: null });
  });

  it('exports SHA-256 hash-chained EditLogView entries to CSV and exposes extended filters', async () => {
    vi.spyOn(editLogService, 'fetchRecentEditLogs').mockResolvedValue([
      {
        id: 'log_1',
        entity_type: 'setting',
        entity_id: 'vt_lock_Sales',
        version_number: 1,
        action: 'SETTING',
        prev_snapshot_json: null,
        curr_snapshot_json: '{"locked_till":"2026-04-30"}',
        changed_fields_json: null,
        reason: 'Locked Sales',
        user_id: 'owner_1',
        machine_name: null,
        app_version: '1.0',
        prev_hash: '0000',
        row_hash: 'abc123def',
        created_at: '2026-04-15T10:00:00Z'
      }
    ]);
    const csvSpy = vi.spyOn(tallyXml, 'exportToCsv').mockImplementation(() => {});

    render(<EditLogView />);
    expect(await screen.findByText(/vt_lock_Sales/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^cheque_register$/i })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Search audit trail/i), { target: { value: 'does_not_match' } });
    expect(screen.queryByText(/vt_lock_Sales/i)).toBeNull();
    fireEvent.change(screen.getByPlaceholderText(/Search audit trail/i), { target: { value: 'vt_lock' } });
    expect(screen.getByText(/vt_lock_Sales/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(csvSpy).toHaveBeenCalled();
  });

  it('displays real 7-day backup overdue alert and prunes older archives in BackupRestoreView', async () => {
    vi.spyOn(backupService, 'getDefaultDir').mockResolvedValue('C:\\Backups');
    vi.spyOn(backupService, 'listBackups').mockResolvedValue([
      { fileName: 'old_bak.lekhabak', filePath: 'C:\\Backups\\old_bak.lekhabak', fileSizeBytes: 2048, createdAt: '2026-01-01T00:00:00Z' }
    ]);
    vi.spyOn(backupService, 'getAutoBackupStatus').mockResolvedValue({
      lastBackupAt: '2026-01-01T00:00:00Z',
      totalBackups: 1,
      warningNoBackupSevenDays: true,
      recentBackups: []
    });
    const pruneSpy = vi.spyOn(backupService, 'pruneBackups').mockResolvedValue(2);

    render(<BackupRestoreView />);
    expect(await screen.findByText(/Backup Overdue \(> 7 days\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Prune \(> 30\)/i }));
    expect(pruneSpy).toHaveBeenCalledWith('C:\\Backups', 30);
  });
});
