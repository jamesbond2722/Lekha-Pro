// @vitest-environment jsdom
import React from 'react';
import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  autoDetectColumnMap,
  buildBundleFromSpreadsheet,
  parseSpreadsheetText
} from '../src/services/spreadsheetImportParser';
import {
  checkLiveDesktopConnection,
  extractCompanyNamesFromResponse,
  fetchLiveDesktopData,
  postLoopbackXml
} from '../electron/engine/liveTallyConnector';
import { TallyMigrationView } from '../src/components/utilities/TallyMigrationView';

const mockRefreshData = vi.fn().mockResolvedValue(undefined);
vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Asha Traders', financialYearStart: '2026-04-01', financialYearEnd: '2027-03-31' },
    ledgers: [],
    vouchers: [],
    stockItems: [],
    periodFrom: '2026-04-01',
    periodTo: '2027-03-31',
    saveLedger: vi.fn(),
    saveVoucher: vi.fn(),
    refreshData: mockRefreshData
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function createMockTransport(responses: string[]) {
  let callIdx = 0;
  return ((_opts: any, cb: (res: any) => void) => {
    const req: any = new EventEmitter();
    req.write = vi.fn();
    req.destroy = vi.fn();
    req.end = () => {
      const res: any = new EventEmitter();
      cb(res);
      const body = responses[callIdx++] ?? '';
      res.emit('data', Buffer.from(body, 'utf8'));
      res.emit('end');
    };
    return req;
  }) as any;
}

describe('Phase 6: Excel/CSV Copy-Paste Importer & Live Port 9000 Connector', () => {
  it('parses Excel tab-separated paste, maps Zoho/Vyapar columns, and builds balanced double-entry bundles', () => {
    const partyTsv = [
      'Contact Name\tContact Type\tOpening Balance\tGST Identification Number (GSTIN)',
      'Sunrise Enterprises\tCustomer\t25000.50\t29ABCDE1234F1Z5',
      'Metro Suppliers\tVendor\t10000\t27AABCU9603R1ZM'
    ].join('\n');
    const parsedParties = parseSpreadsheetText(partyTsv);
    expect(parsedParties.delimiter).toBe('\t');
    const map = autoDetectColumnMap(parsedParties.headers, 'ledgers', 'zoho');
    const partyBundle = buildBundleFromSpreadsheet(parsedParties, 'ledgers', map, 'Asha Traders');
    expect(partyBundle.ledgers).toHaveLength(2);
    expect(partyBundle.ledgers[0]).toMatchObject({
      name: 'Sunrise Enterprises',
      parent: 'Sundry Debtors',
      openingBalancePaise: 2500050,
      openingBalanceType: 'Dr'
    });
    expect(partyBundle.ledgers[1]).toMatchObject({
      name: 'Metro Suppliers',
      parent: 'Sundry Creditors',
      openingBalancePaise: 1000000,
      openingBalanceType: 'Cr'
    });

    const vchCsv = [
      'Date,Invoice No,Voucher Type,Party Name,Taxable Amount,CGST,SGST,IGST,Grand Total',
      '05-04-2026,INV-101,Sales,Sunrise Enterprises,10000,900,900,0,11800'
    ].join('\n');
    const parsedVch = parseSpreadsheetText(vchCsv);
    const vchBundle = buildBundleFromSpreadsheet(parsedVch, 'vouchers', autoDetectColumnMap(parsedVch.headers, 'vouchers'));
    expect(vchBundle.vouchers).toHaveLength(1);
    expect(vchBundle.unbalancedVouchers).toHaveLength(0);
    expect(vchBundle.vouchers[0].date).toBe('2026-04-05');
    expect(vchBundle.vouchers[0].totalAmountPaise).toBe(1180000);
  });

  it('connects to local loopback XML gateway on Port 9000, extracts companies, and pulls data cleanly', async () => {
    const listXml = '<ENVELOPE><BODY><DATA><COLLECTION><COMPANY><NAME>Asha Books</NAME></COMPANY></COLLECTION></DATA></BODY></ENVELOPE>';
    const accountsXml = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><LEDGER NAME="Cash"><PARENT>Cash-in-Hand</PARENT></LEDGER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
    const daybookXml = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
    expect(extractCompanyNamesFromResponse(listXml)).toEqual(['Asha Books']);

    const smartTransport = ((_opts: any, cb: (res: any) => void) => {
      let sentXml = '';
      const req: any = new EventEmitter();
      req.write = (chunk: string) => {
        sentXml += String(chunk);
      };
      req.destroy = vi.fn();
      req.end = () => {
        const res: any = new EventEmitter();
        cb(res);
        let body = '<ENVELOPE/>';
        if (sentXml.includes('List of Companies')) body = listXml;
        else if (sentXml.includes('List of Accounts')) body = accountsXml;
        else if (sentXml.includes('Day Book')) body = daybookXml;
        res.emit('data', Buffer.from(body, 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const raw = await postLoopbackXml(9000, '<ENVELOPE/>', 2000, createMockTransport([listXml]));
    expect(raw).toContain('Asha Books');

    const ping = await checkLiveDesktopConnection(9000, smartTransport);
    expect(ping.connected).toBe(true);
    expect(ping.companies).toEqual(['Asha Books']);

    const fetched = await fetchLiveDesktopData({ port: 9000, companyName: 'Asha Books' }, smartTransport);
    expect(fetched.success).toBe(true);
    expect(fetched.mastersXml).toContain('Cash');
  });

  it('allows pasting CSV/Excel rows directly in TallyMigrationView and testing Live Port 9000 sync', async () => {
    const mockImport = vi.fn().mockResolvedValue({
      success: true, groupsCreated: 0, unitsCreated: 0, stockGroupsCreated: 0, godownsCreated: 0,
      stockItemsImported: 0, ledgersImported: 1, vouchersImported: 0,
      vouchersSkippedDuplicate: 0, vouchersSkippedUnbalanced: 0, detectedYears: [], warnings: []
    });
    const mockPing = vi.fn().mockResolvedValue({ connected: true, port: 9000, companies: ['Asha Books'], message: 'Connected on port 9000.' });
    (window as any).lekhaDb = { importTallyBundle: mockImport, pingLiveImport: mockPing };

    render(<TallyMigrationView />);
    const pasteArea = screen.getByLabelText(/Paste rows copied from Excel/i);
    fireEvent.change(pasteArea, {
      target: { value: 'Party Name,Account Group,Opening Balance,Dr/Cr\nBeta Retail,Sundry Debtors,5000,Dr' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyze & Preview Import/i }));
    await waitFor(() => expect(screen.getByText(/Analyzed Import Bundle/i)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Import All Analyzed Data Now/i }));
    await waitFor(() => expect(mockImport).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: /Direct Live Sync \(Port 9000\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Test Connection \(Port 9000\)/i }));
    await waitFor(() => expect(screen.getByText(/Connected on port 9000/i)).toBeTruthy());
  });
});
