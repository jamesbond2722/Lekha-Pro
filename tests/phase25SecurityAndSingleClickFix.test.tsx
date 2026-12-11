// @vitest-environment jsdom
import React from 'react';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { openAppDatabaseFile } from '../electron/db/appDb';
import { seedCompanyDatabase } from '../electron/db/queries';
import { describeCompanyFile } from '../electron/db/queries/companyListQuery';
import { splitCompanyDatabase } from '../electron/engine/splitCompanyEngine';
import {
  addUser,
  authenticateCompanySwitch,
  login,
  saveCompanyAccess,
  setupOwner
} from '../electron/engine/auth/authService';
import {
  endSession,
  getSession,
  isSessionCompanyAuthorized
} from '../electron/engine/auth/session';
import { CompanyModal } from '../src/components/modals/CompanyModal';
import { RecentCompaniesList } from '../src/components/modals/RecentCompaniesList';
import { SwitchCompanyLoginModal } from '../src/components/modals/SwitchCompanyLoginModal';

const mockSwitchCompany = vi.fn().mockResolvedValue(false);
let mockSwitchCompanyError: string | null = null;

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Shohib Enterprises',
      gstin: '',
      state: 'Karnataka',
      stateCode: '29',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      filePath: 'C:\\demo\\shohib.lekha'
    },
    data: {
      companies: [
        {
          id: 'c1',
          name: 'Shohib Enterprises',
          gstin: '',
          state: 'Karnataka',
          filePath: 'C:\\demo\\shohib.lekha'
        },
        {
          id: 'c2',
          name: 'Second Books',
          gstin: '',
          state: 'Maharashtra',
          filePath: 'C:\\demo\\second.lekha'
        }
      ]
    },
    recentCompanies: [
      {
        id: 'c2',
        name: 'Second Books',
        filePath: 'C:\\demo\\second.lekha',
        fileName: 'second.lekha',
        gstin: null,
        state: 'Maharashtra',
        financialYearStart: '2025-04-01',
        financialYearEnd: '2026-03-31',
        readable: true,
        lastOpenedAt: '2026-12-01T00:00:00Z',
        exists: true
      }
    ],
    isCompanyModalOpen: true,
    setIsCompanyModalOpen: vi.fn(),
    switchCompany: mockSwitchCompany,
    switchCompanyError: mockSwitchCompanyError,
    clearSwitchCompanyError: vi.fn(),
    closeCompany: vi.fn(),
    saveCompany: vi.fn(),
    refreshData: vi.fn()
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useOptionalAuth: () => ({
    user: { userId: 'u1', username: 'owner', displayName: 'Owner', role: 'Owner' }
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mockSwitchCompanyError = null;
  endSession();
});

describe('Phase 25: Single-click company opening, cross-company lock & split dates', () => {
  it('opens a company when single-clicking anywhere on its row and deduplicates recent vs all companies', () => {
    render(<CompanyModal />);

    // Recent company should be merged once, not duplicated under both Recent and All Companies.
    const matches = screen.getAllByText('Second Books');
    expect(matches).toHaveLength(1);

    fireEvent.click(matches[0]);
    expect(mockSwitchCompany).toHaveBeenCalledTimes(1);
    expect(mockSwitchCompany).toHaveBeenCalledWith('C:\\demo\\second.lekha');
  });

  it('shows exact backend switch permission errors instead of a fake missing-file message', () => {
    mockSwitchCompanyError = 'Sita is not allowed to open this company.';
    render(<CompanyModal />);
    expect(screen.getByRole('alert').textContent).toContain('Sita is not allowed to open this company.');
  });

  it('opens a recent company when single-clicking anywhere on the RecentCompaniesList card', () => {
    const onOpen = vi.fn();
    render(
      <RecentCompaniesList
        companies={[
          {
            id: 'r1',
            name: 'Alpha Books',
            filePath: 'C:\\demo\\alpha.lekha',
            fileName: 'alpha.lekha',
            gstin: null,
            state: 'Gujarat',
            financialYearStart: '2025-04-01',
            financialYearEnd: '2026-03-31',
            readable: true,
            lastOpenedAt: null,
            exists: true
          }
        ]}
        onOpen={onOpen}
      />
    );

    fireEvent.click(screen.getByText('Alpha Books'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0][0].name).toBe('Alpha Books');
  });

  it('submits target-company credentials via SwitchCompanyLoginModal', () => {
    const onSubmit = vi.fn(async () => {});
    const onCancel = vi.fn();
    render(
      <SwitchCompanyLoginModal
        pending={{ filePath: 'C:\\demo\\beta.lekha', companyName: 'Beta Books', error: null }}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Enter password'), {
      target: { value: 'Secret@123' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Open Beta Books/i }));
    expect(onSubmit).toHaveBeenCalledWith('owner', 'Secret@123');
  });

  it('scopes company authorization to the logged-in company and requires re-auth when switching', () => {
    const tempDir = path.resolve(__dirname, '../temp_test_phase25_auth');
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.mkdirSync(tempDir, { recursive: true });
    try {
      const appDb = openAppDatabaseFile(
        path.join(tempDir, 'app.db'),
        path.resolve(__dirname, '../electron/migrations')
      );
      try {
        setupOwner(appDb, {
          fullName: 'Main Owner',
          username: 'mainowner',
          password: 'OwnerPassword123'
        });
        const clerk = addUser(appDb, {
          fullName: 'Clerk One',
          username: 'clerk1',
          role: 'DataEntry',
          password: 'ClerkPassword123'
        });
        const compA = path.join(tempDir, 'comp_a.lekha');
        const compB = path.join(tempDir, 'comp_b.lekha');
        saveCompanyAccess(appDb, clerk.id, [{ company_file: compA, role: 'DataEntry' }]);

        // Clerk cannot log into unassigned Company B at startup.
        expect(() => login(appDb, 'clerk1', 'ClerkPassword123', compB)).toThrow(/not allowed/i);

        // Logging into Company A unlocks ONLY Company A, never Company B.
        login(appDb, 'clerk1', 'ClerkPassword123', compA);
        expect(isSessionCompanyAuthorized(compA)).toBe(true);
        expect(isSessionCompanyAuthorized(compB)).toBe(false);

        // Owner switching to Company B updates session securely only with right password; wrong password keeps Clerk in A.
        expect(() => authenticateCompanySwitch(appDb, compB, 'mainowner', 'WrongPass')).toThrow(/wrong/i);
        expect(getSession()?.username).toBe('clerk1');

        const switched = authenticateCompanySwitch(appDb, compB, 'mainowner', 'OwnerPassword123');
        expect(switched.user.username).toBe('mainowner');
        expect(isSessionCompanyAuthorized(compB)).toBe(true);
      } finally {
        appDb.close();
      }
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
    }
  });

  it('produces valid non-inverted archive FY dates on split and sanitizes legacy inverted headers', () => {
    const tempDir = path.resolve(__dirname, '../temp_test_phase25_split');
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.mkdirSync(tempDir, { recursive: true });
    try {
      const srcPath = path.join(tempDir, 'shohib.lekha');
      seedCompanyDatabase({
        filePath: srcPath,
        companyName: 'Shohib Enterprises',
        state: 'Karnataka',
        stateCode: '29',
        financialYearStart: '2026-04-01',
        financialYearEnd: '2027-03-31',
        booksBeginningFrom: '2026-04-01',
        entityType: 'PROPRIETORSHIP',
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'UNREGISTERED',
        proprietorName: 'Shohib',
        templatesDir: path.resolve(__dirname, '../electron/templates'),
        migrationsDir: path.resolve(__dirname, '../electron/migrations')
      } as any);

      // Split at 2022-04-01 while settings start was 2026-04-01 -> archive must clamp start to 2021-04-01..2022-03-31.
      const res = splitCompanyDatabase({ sourcePath: srcPath, splitDate: '2022-04-01' });
      const archiveInfo = describeCompanyFile(res.archiveFilePath);
      expect(archiveInfo.financialYearEnd).toBe('2022-03-31');
      expect(archiveInfo.financialYearStart).toBe('2021-04-01');

      // Also verify describeCompanyFile repairs already-written inverted headers on read.
      const db = new Database(srcPath);
      db.prepare("UPDATE settings SET financial_year_start = '2026-04-01', financial_year_end = '2022-03-31'").run();
      db.close();
      const fixedLegacy = describeCompanyFile(srcPath);
      expect(fixedLegacy.financialYearStart).toBe('2021-04-01');
      expect(fixedLegacy.financialYearEnd).toBe('2022-03-31');
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
    }
  });
});
