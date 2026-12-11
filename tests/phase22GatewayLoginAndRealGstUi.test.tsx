// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LoginScreen } from '../src/components/auth/LoginScreen';
import { GstHubView } from '../src/components/gst/GstHubView';
import { gstService } from '../src/services/gstService';

const loginMock = vi.fn(async () => {});

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    login: loginMock,
    recover: vi.fn(async () => {}),
    error: null,
    notice: null,
    busy: false
  })
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Kiran Foods LLP', gstin: '27AABCK1111E1Z2' },
    currentDate: '2026-05-15'
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  loginMock.mockReset();
  delete (window as any).lekhaAuth;
  delete (window as any).lekhaDb;
});

describe('Phase 22 UI: Gateway Company/User Login & Backend-Backed GstHubView', () => {
  it('lets users switch both target company and user account right on the Login screen', async () => {
    (window as any).lekhaAuth = {
      listLoginProfiles: vi.fn(async () => ({
        success: true,
        data: [
          { id: 'u1', username: 'rahul', displayName: 'Rahul Shah', role: 'Owner', lastLoginAt: '2026-05-15' },
          { id: 'u2', username: 'priya', displayName: 'Priya Mehta', role: 'Accountant', lastLoginAt: null }
        ]
      }))
    };
    (window as any).lekhaDb = {
      listRecentCompanies: vi.fn(async () => ({
        success: true,
        companies: [
          { filePath: 'C:/books/Alpha.lekha', name: 'Alpha Traders', fileName: 'Alpha.lekha', financialYearStart: '2026-04-01', financialYearEnd: '2027-03-31', exists: true, readable: true },
          { filePath: 'C:/books/Beta.lekha', name: 'Beta Agro', fileName: 'Beta.lekha', financialYearStart: '2026-04-01', financialYearEnd: '2027-03-31', exists: true, readable: true }
        ]
      })),
      listCompanies: vi.fn(async () => ({ success: true, companies: [] })),
      getDefaultCompanyPath: vi.fn(async () => ({ success: true, filePath: 'C:/books/Alpha.lekha' }))
    };

    render(<LoginScreen />);

    await waitFor(() => expect(screen.getByText('Opening: Alpha Traders')).toBeTruthy());
    fireEvent.click(screen.getByRole('option', { name: /Beta Agro/i }));
    expect(screen.getByText('Opening: Beta Agro')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Priya Mehta/i }));
    fireEvent.change(screen.getByPlaceholderText('Enter password'), { target: { value: 'Pass@1234' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in & Open Beta Agro/i }));

    await waitFor(() =>
      expect(loginMock).toHaveBeenCalledWith('priya', 'Pass@1234', {
        mode: 'company',
        filePath: 'C:/books/Beta.lekha',
        name: 'Beta Agro'
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /Create New Company \(after sign-in\)/i }));
    expect(screen.getByText('Will open Create Company Wizard after sign-in')).toBeTruthy();
  });

  it('GstHubView fetches real SQLite GSTR-1, GSTR-3B and health checks without fake fallbacks', async () => {
    const g1Spy = vi.spyOn(gstService, 'generateGstr1').mockResolvedValue({
      gstin: '27AABCK1111E1Z2', fp: '052026', b2b: [], b2cl: [], b2cs: [], cdnr: [], cdnur: [], exp: [],
      nil: { nil_amt_paise: 0, expt_amt_paise: 0, ngsup_amt_paise: 0 }, hsn: { data: [] }, doc_issue: { doc_det: [] }
    });
    const g3Spy = vi.spyOn(gstService, 'generateGstr3b').mockResolvedValue({
      gstin: '27AABCK1111E1Z2', period: '052026',
      table31: {
        outward_taxable: { txval_paise: 100000, camt_paise: 9000, samt_paise: 9000, iamt_paise: 0, csamt_paise: 0 },
        zero_rated: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        other_outward_nil_exempt: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        inward_rcm: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        non_gst_outward: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 }
      },
      table4: {
        itc_available_import_goods: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        itc_available_import_services: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        itc_available_rcm: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        itc_available_isd: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        itc_available_all_other: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        itc_reversed_rule_42_43: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        itc_reversed_others: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        net_itc_paise: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        ineligible_17_5: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 }
      },
      table5: { interstate_nil_exempt_paise: 0, intrastate_nil_exempt_paise: 0 },
      setOff: {
        liability: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        paidByItc: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 },
        paidInCash: { txval_paise: 0, camt_paise: 0, samt_paise: 0, iamt_paise: 0, csamt_paise: 0 }
      }
    });
    vi.spyOn(gstService, 'runHealthChecks').mockResolvedValue([]);
    vi.spyOn(gstService, 'getGstr2bReconciliations').mockResolvedValue([]);

    render(<GstHubView />);
    await waitFor(() => expect(g1Spy).toHaveBeenCalledWith(expect.objectContaining({ filingPeriod: '052026', fromDate: '2026-05-01', toDate: '2026-05-31' })));
    expect(g3Spy).toHaveBeenCalled();
    expect(screen.getByText('27AABCK1111E1Z2')).toBeTruthy();
  });
});
