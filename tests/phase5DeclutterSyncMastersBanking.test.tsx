// @vitest-environment jsdom
import React from 'react';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { buildDateChunks } from '../electron/engine/liveTallyQueries';
import { formatLiveSyncError } from '../electron/engine/liveTallyTransport';
import { fetchLiveDesktopData } from '../electron/engine/liveTallyConnector';
import { LiveConnectorPanel } from '../src/components/utilities/LiveConnectorPanel';
import { TallyMigrationView } from '../src/components/utilities/TallyMigrationView';
import { MastersHeader } from '../src/components/masters/MastersHeader';
import { CreateLedgerForm } from '../src/components/masters/CreateLedgerForm';
import { BankingBrsView } from '../src/components/banking/BankingBrsView';
import { bankingService } from '../src/services/bankingService';
import * as bankNeftHelper from '../src/components/banking/bankingActionsHelper';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'Phase 5 Traders', financialYearStart: '2026-04-01', financialYearEnd: '2027-03-31', state: 'Karnataka', stateCode: '29' },
      groups: [
        { id: 'grp_cash', name: 'Cash-in-Hand', nature: 'Asset', fsLineCode: 'BS.A.C.CB', affectsGrossProfit: false, isSystem: true },
        { id: 'grp_debtors', name: 'Sundry Debtors', nature: 'Asset', fsLineCode: 'BS.A.C.TR', affectsGrossProfit: false, isSystem: true }
      ],
      ledgers: [
        { id: 'led_bank', name: 'SBI Current A/c', groupId: 'grp_bank_accounts', isBankOrCash: true, openingBalancePaise: 100000, openingBalanceType: 'Dr' }
      ],
      vouchers: [],
      stockItems: [],
      currentDate: '2026-12-05',
      setActiveView: vi.fn(),
      refreshData: vi.fn().mockResolvedValue(undefined),
      saveLedger: vi.fn().mockResolvedValue(undefined)
    })
  };
});

describe('Phase 5: Resilient Live Sync, Guided Migration, Calm Masters & Clean Banking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    delete (window as any).lekhaDb;
  });

  it('builds weekly chunks cleanly and turns Invalid string length / ETIMEDOUT / SQLITE_ into plain English', () => {
    const weekly = buildDateChunks('2026-04-01', '2026-04-21', 7);
    expect(weekly).toHaveLength(3);
    expect(weekly[0]).toEqual({ fromIso: '2026-04-01', toIso: '2026-04-07', label: '2026-04-01 → 2026-04-07' });

    const strErr = formatLiveSyncError(new Error('RangeError: Invalid string length'));
    expect(strErr).toMatch(/Retry in Smaller Batches/i);
    expect(strErr).not.toMatch(/Invalid string length|RangeError/);

    const dbErr = formatLiveSyncError(new Error('SQLITE_FULL: database or disk is full'));
    expect(dbErr).toMatch(/free disk space/i);
    expect(dbErr).not.toContain('SQLITE_FULL');
  });

  it('splits Ledgers alphabetically when full Ledger collection also fails with Invalid string length and reports skipped optional masters', async () => {
    const mockTransport = ((_opts: any, cb: (res: any) => void) => {
      let sentXml = '';
      const req: any = new EventEmitter();
      req.write = (c: string) => { sentXml += String(c); };
      req.destroy = vi.fn();
      req.end = () => {
        const res: any = new EventEmitter();
        if (sentXml.includes('List of Accounts') || sentXml.includes('LekhaLedgerList') || sentXml.includes('LekhaGodownList')) {
          setTimeout(() => req.emit('error', new Error('Invalid string length')), 0);
          return;
        }
        cb(res);
        let body = '<ENVELOPE><BODY><DATA/></BODY></ENVELOPE>';
        if (sentXml.includes('LekhaGroupList')) {
          body = '<ENVELOPE><BODY><DATA><COLLECTION><GROUP NAME="Alpha Debtors"><PARENT>Sundry Debtors</PARENT></GROUP></COLLECTION></DATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('LekhaLedger_AE')) {
          body = '<ENVELOPE><BODY><DATA><COLLECTION><LEDGER NAME="Arjun Traders"><PARENT>Alpha Debtors</PARENT></LEDGER></COLLECTION></DATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('Day Book')) {
          body = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><VOUCHER VCHTYPE="Receipt"><DATE>20260405</DATE><VOUCHERNUMBER>R-10</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-100</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>Arjun Traders</LEDGERNAME><AMOUNT>100</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
        }
        res.emit('data', Buffer.from(body, 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const res = await fetchLiveDesktopData(
      { port: 9000, companyName: 'Mega Co', fromDate: '2026-04-01', toDate: '2026-04-07', chunkDays: 7, parseInMain: true },
      mockTransport
    );

    expect(res.success).toBe(true);
    expect(res.parsedBundle?.ledgers.some((l) => l.name === 'Arjun Traders')).toBe(true);
    expect(res.warnings?.some((w) => w.includes('Skipped Godowns / Locations'))).toBe(true);
    expect(res.warnings?.some((w) => w.includes('alphabetically in batches'))).toBe(true);
  });

  it('offers 1-click Retry in Smaller Batches in LiveConnectorPanel and renders 3 guided steps in TallyMigrationView', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce({ success: false, port: 9000, error: 'RangeError: Invalid string length' })
      .mockResolvedValueOnce({
        success: true,
        port: 9000,
        companyName: 'Mega Co',
        parsedBundle: {
          companyName: 'Mega Co',
          groups: [],
          units: [],
          stockGroups: [],
          godowns: [],
          stockItems: [],
          ledgers: [],
          vouchers: [],
          unbalancedVouchers: [],
          detectedYears: [],
          logs: []
        }
      });
    (window as any).lekhaDb = { fetchLiveImport: fetchSpy };

    const onBundle = vi.fn();
    render(<LiveConnectorPanel onBundleReady={onBundle} onError={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Pull Live Data/i }));
    const retryBtn = await screen.findByRole('button', { name: /Retry in Smaller Batches \(Weekly\)/i });
    expect(screen.queryByText(/Invalid string length/i)).toBeNull();

    fireEvent.click(retryBtn);
    await waitFor(() => expect(fetchSpy).toHaveBeenLastCalledWith(expect.objectContaining({ chunkDays: 7 })));
    expect(onBundle).toHaveBeenCalledTimes(1);

    cleanup();
    render(<TallyMigrationView />);
    expect(screen.getByText('1. Choose Source')).toBeTruthy();
    expect(screen.getByText('2. Review Summary')).toBeTruthy();
    expect(screen.getByText('3. Import Safely')).toBeTruthy();
  });

  it('hides disabled Godowns/Cost Centres and tucks Units/Categories in Other Masters & More Details in Ledger form', () => {
    render(
      <MastersHeader
        activeTab="ledgers"
        setActiveTab={vi.fn()}
        search=""
        setSearch={vi.fn()}
        ledgersCount={5}
        groupsCount={10}
        stockItemsCount={3}
        unitsCount={2}
        categoriesCount={1}
        godownsCount={0}
        showGodowns={false}
        showCostCentres={false}
        onBack={vi.fn()}
        onNewLedger={vi.fn()}
        onNewStockGroup={vi.fn()}
        onNewStockItem={vi.fn()}
        onNewCategory={vi.fn()}
        onNewUnit={vi.fn()}
        onNewGodown={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /Godowns/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cost Centres/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Other Masters/i }));
    expect(screen.getByRole('button', { name: /Units \(2\)/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Godowns/i })).toBeNull();

    cleanup();
    render(<CreateLedgerForm onCancel={vi.fn()} />);
    expect(screen.queryByPlaceholderText(/e.g. Shop No. 12/i)).toBeNull();
    expect(screen.queryByText(/Credit Period/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /More Details/i }));
    expect(screen.getByText(/Credit Period/i)).toBeTruthy();
  });

  it('streamlines BankingBrsView header with Bank Selector, Import CSV, and More Bank Actions menu', async () => {
    vi.spyOn(bankingService, 'getBrsRows').mockResolvedValue([]);
    vi.spyOn(bankingService, 'getChequeRegister').mockResolvedValue([]);
    vi.spyOn(bankingService, 'listPdcVouchers').mockResolvedValue([]);
    vi.spyOn(bankingService, 'listChequeBooks').mockResolvedValue([]);
    vi.spyOn(bankingService, 'getChequePrintConfig').mockResolvedValue(null);
    const csvSpy = vi.spyOn(bankNeftHelper, 'downloadVendorNeftCsv').mockResolvedValue('Exported HDFC Payment CSV.');

    render(<BankingBrsView />);
    expect(screen.queryByLabelText('NEFT Export Bank Format')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /More Bank Actions/i }));
    fireEvent.click(screen.getByRole('button', { name: /HDFC Bank Payment CSV/i }));
    await waitFor(() => expect(csvSpy).toHaveBeenCalledWith(expect.any(Array), expect.any(Array), 'HDFC', 'SBI Current A/c', '2026-12-05'));
  });
});
