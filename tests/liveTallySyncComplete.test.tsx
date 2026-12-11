// @vitest-environment jsdom
import React from 'react';
import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  buildMonthlyDateChunks,
  extractCompanyInfos,
  inferDatesFromCompanyName
} from '../electron/engine/liveTallyQueries';
import { checkLiveDesktopConnection, fetchLiveDesktopData } from '../electron/engine/liveTallyConnector';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { parseTallyXmlDocument, mergeTallyBundles } from '../src/services/tallyXmlParser';
import { LiveConnectorPanel } from '../src/components/utilities/LiveConnectorPanel';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Complete Direct Live Sync (Port 9000) & TallyPrime Parser', () => {
  it('auto-detects company FY dates from XML tags or company name like KSPCB 01.04.22 TO 31.03.23', () => {
    expect(inferDatesFromCompanyName('KSPCB 01.04.22 TO 31.03.23')).toEqual({
      fromDate: '2022-04-01',
      toDate: '2023-03-31'
    });

    const infos = extractCompanyInfos(`
      <ENVELOPE><BODY><DATA><COLLECTION>
        <COMPANY NAME="KSPCB 01.04.22 TO 31.03.23">
          <STARTINGFROM>20220401</STARTINGFROM>
          <ENDINGAT>20230331</ENDINGAT>
          <GSTREGISTRATIONNUMBER>29AABCK1234F1Z5</GSTREGISTRATIONNUMBER>
        </COMPANY>
      </COLLECTION></DATA></BODY></ENVELOPE>
    `);
    expect(infos).toHaveLength(1);
    expect(infos[0]).toMatchObject({
      name: 'KSPCB 01.04.22 TO 31.03.23',
      fromDate: '2022-04-01',
      toDate: '2023-03-31',
      gstin: '29AABCK1234F1Z5'
    });

    const chunks = buildMonthlyDateChunks('2022-04-01', '2023-03-31');
    expect(chunks).toHaveLength(12);
    expect(chunks[0]).toEqual({ fromIso: '2022-04-01', toIso: '2022-04-30', label: 'Apr 2022' });
    expect(chunks[11]).toEqual({ fromIso: '2023-03-01', toIso: '2023-03-31', label: 'Mar 2023' });
  });

  it('pulls masters, inventory collections, and month-by-month vouchers sequentially with half-month retry on timeout', async () => {
    const progressLog: string[] = [];
    let aprAttempt = 0;

    const mockTransport = ((_opts: any, cb: (res: any) => void) => {
      let sentXml = '';
      const req: any = new EventEmitter();
      req.write = (chunk: string) => {
        sentXml += String(chunk);
      };
      req.destroy = vi.fn();
      req.end = () => {
        const res: any = new EventEmitter();

        if ((sentXml.includes('Voucher Register') || sentXml.includes('Day Book')) && sentXml.includes('20220401') && sentXml.includes('20220430')) {
          aprAttempt += 1;
          if (aprAttempt === 1) {
            setTimeout(() => req.emit('timeout'), 0);
            return;
          }
        }

        cb(res);
        let body = '<ENVELOPE><BODY><DATA/></BODY></ENVELOPE>';
        if (sentXml.includes('List of Companies')) {
          body = '<ENVELOPE><BODY><DATA><COLLECTION><COMPANY NAME="KSPCB 01.04.22 TO 31.03.23"><STARTINGFROM>20220401</STARTINGFROM></COMPANY></COLLECTION></DATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('List of Accounts')) {
          body = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><LEDGER NAME="Customer A"><PARENT>Sundry Debtors</PARENT><OPENINGBALANCE>5,000.00 Dr</OPENINGBALANCE></LEDGER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('LekhaStockItemList')) {
          body = '<ENVELOPE><BODY><DATA><COLLECTION><STOCKITEM NAME="Steel Rod"><BASEUNITS>Kg</BASEUNITS></STOCKITEM></COLLECTION></DATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('Voucher Register') || sentXml.includes('Day Book')) {
          const vDate = sentXml.includes('202205') ? '20220502' : '20220402';
          body = `<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><VOUCHER VCHTYPE="Receipt"><DATE>${vDate}</DATE><VOUCHERNUMBER>R-1</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-1000</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>Customer A</LEDGERNAME><AMOUNT>1000</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
        }
        res.emit('data', Buffer.from(body, 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const ping = await checkLiveDesktopConnection(9000, mockTransport);
    expect(ping.connected).toBe(true);
    expect(ping.companyDetails?.[0]?.fromDate).toBe('2022-04-01');

    const res = await fetchLiveDesktopData(
      {
        port: 9000,
        companyName: 'KSPCB 01.04.22 TO 31.03.23',
        fromDate: '2022-04-01',
        toDate: '2022-05-31',
        onProgress: (p) => progressLog.push(p.detail)
      },
      mockTransport
    );

    expect(res.success).toBe(true);
    expect(res.xmlDocuments?.length).toBeGreaterThanOrEqual(4);
    expect(res.mastersXml).toContain('Steel Rod');
    expect(res.vouchersXml).toContain('R-1');
    expect(progressLog.some((msg) => msg.includes('Apr 2022'))).toBe(true);
    expect(progressLog.some((msg) => msg.includes('May 2022'))).toBe(true);
  });

  it('parses TallyPrime 3.0+ nested GST/HSN tags and balanced item-invoice ACCOUNTINGALLOCATIONS.LIST', () => {
    const masterXml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <LEDGER NAME="Mysore Hardware">
          <PARENT>Sundry Debtors</PARENT>
          <OPENINGBALANCE>12,500.00 Dr</OPENINGBALANCE>
          <LEDMAILINGDETAILS.LIST>
            <STATE>Karnataka</STATE>
            <ADDRESS.LIST><ADDRESS>MG Road</ADDRESS><ADDRESS>Mysuru</ADDRESS></ADDRESS.LIST>
          </LEDMAILINGDETAILS.LIST>
          <LEDGSTREGDETAILS.LIST>
            <GSTIN>29ABCDE1234F1Z5</GSTIN>
          </LEDGSTREGDETAILS.LIST>
        </LEDGER>
        <STOCKITEM NAME="Cement Bag">
          <BASEUNITS>Bags</BASEUNITS>
          <OPENINGBALANCE>50 Bags</OPENINGBALANCE>
          <HSNDETAILS.LIST><HSNCODE>2523</HSNCODE></HSNDETAILS.LIST>
          <GSTDETAILS.LIST>
            <STATEWISEDETAILS.LIST>
              <RATEDETAILS.LIST><GSTRATEDUTYHEAD>Central Tax</GSTRATEDUTYHEAD><GSTRATE>14</GSTRATE></RATEDETAILS.LIST>
              <RATEDETAILS.LIST><GSTRATEDUTYHEAD>State Tax</GSTRATEDUTYHEAD><GSTRATE>14</GSTRATE></RATEDETAILS.LIST>
            </STATEWISEDETAILS.LIST>
          </GSTDETAILS.LIST>
        </STOCKITEM>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
    `;

    const itemInvoiceXml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <VOUCHER VCHTYPE="Sales">
          <DATE>20220401</DATE>
          <VOUCHERNUMBER>INV-1</VOUCHERNUMBER>
          <LEDGERENTRIES.LIST><LEDGERNAME>Mysore Hardware</LEDGERNAME><AMOUNT>-12800</AMOUNT></LEDGERENTRIES.LIST>
          <LEDGERENTRIES.LIST><LEDGERNAME>CGST</LEDGERNAME><AMOUNT>1400</AMOUNT></LEDGERENTRIES.LIST>
          <LEDGERENTRIES.LIST><LEDGERNAME>SGST</LEDGERNAME><AMOUNT>1400</AMOUNT></LEDGERENTRIES.LIST>
          <INVENTORYENTRIES.LIST>
            <STOCKITEMNAME>Cement Bag</STOCKITEMNAME>
            <BILLEDQTY>10 Bags</BILLEDQTY>
            <RATE>1000/Bags</RATE>
            <AMOUNT>10000</AMOUNT>
            <ACCOUNTINGALLOCATIONS.LIST>
              <LEDGERNAME>Sales @ 28%</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>10000</AMOUNT>
            </ACCOUNTINGALLOCATIONS.LIST>
          </INVENTORYENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
    `;

    const bundle = mergeTallyBundles([
      parseTallyXmlDocument(masterXml, 'Masters'),
      parseTallyXmlDocument(itemInvoiceXml, 'ItemInvoice')
    ]);

    expect(bundle.ledgers[0]).toMatchObject({
      name: 'Mysore Hardware',
      openingBalancePaise: 1250000,
      openingBalanceType: 'Dr',
      gstin: '29ABCDE1234F1Z5',
      state: 'Karnataka',
      address: 'MG Road, Mysuru'
    });
    expect(bundle.stockItems[0]).toMatchObject({
      name: 'Cement Bag',
      hsnCode: '2523',
      gstRatePercent: 28,
      openingQtyMilli: 50000
    });
    expect(bundle.unbalancedVouchers).toHaveLength(0);
    expect(bundle.vouchers[0].entries.some((e) => e.ledgerName === 'Sales @ 28%' && e.type === 'Cr')).toBe(true);
  });

  it('auto-updates From Date and To Date in LiveConnectorPanel when Test Connection detects Tally company dates', async () => {
    const onReady = vi.fn();
    (window as any).lekhaDb = {
      pingLiveImport: vi.fn().mockResolvedValue({
        connected: true,
        port: 9000,
        companies: ['KSPCB 01.04.22 TO 31.03.23'],
        companyDetails: [{ name: 'KSPCB 01.04.22 TO 31.03.23', fromDate: '2022-04-01', toDate: '2023-03-31' }],
        message: 'Connected on port 9000. Found 1 open company(s).'
      })
    };

    render(
      <LiveConnectorPanel
        defaultFromDate="2026-04-01"
        defaultToDate="2027-03-31"
        onBundleReady={onReady}
        onError={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Test Connection \(Port 9000\)/i }));
    await waitFor(() => expect(screen.getByText(/Period set to 2022-04-01 → 2023-03-31/i)).toBeTruthy());

    expect((screen.getByLabelText(/From Date/i) as HTMLInputElement).value).toBe('2022-04-01');
    expect((screen.getByLabelText(/To Date/i) as HTMLInputElement).value).toBe('2023-03-31');
  });

  it('prevents Invalid string length by splitting oversized List of Accounts/DayBook chunks and parsing in Node main', async () => {
    const bigMockTransport = ((_opts: any, cb: (res: any) => void) => {
      let sentXml = '';
      const req: any = new EventEmitter();
      req.write = (c: string) => {
        sentXml += String(c);
      };
      req.destroy = vi.fn();
      req.end = () => {
        const res: any = new EventEmitter();
        if (sentXml.includes('List of Accounts')) {
          setTimeout(() => req.emit('error', new Error('Invalid string length')), 0);
          return;
        }
        if ((sentXml.includes('Voucher Register') || sentXml.includes('Day Book')) && sentXml.includes('20220401') && sentXml.includes('20220430')) {
          setTimeout(() => req.emit('error', new Error('CHUNK_TOO_LARGE: Response exceeded limit')), 0);
          return;
        }
        cb(res);
        let body = '<ENVELOPE><BODY><DATA/></BODY></ENVELOPE>';
        if (sentXml.includes('LekhaGroupList')) {
          body = '<ENVELOPE><BODY><DATA><COLLECTION><GROUP NAME="Project Debtors"><PARENT>Sundry Debtors</PARENT></GROUP></COLLECTION></DATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('LekhaLedgerList')) {
          body = '<ENVELOPE><BODY><DATA><COLLECTION><LEDGER NAME="KSPCB Fee A/c"><PARENT>Project Debtors</PARENT><OPENINGBALANCE>2,000.00 Cr</OPENINGBALANCE><LEDGSTREGDETAILS.LIST><GSTIN>29AABCK1234F1Z5</GSTIN></LEDGSTREGDETAILS.LIST></LEDGER></COLLECTION></DATA></BODY></ENVELOPE>';
        } else if (sentXml.includes('Voucher Register') || sentXml.includes('Day Book')) {
          body = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><VOUCHER VCHTYPE="Receipt"><DATE>20220405</DATE><VOUCHERNUMBER>REC-9</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-500</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>KSPCB Fee A/c</LEDGERNAME><AMOUNT>500</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
        }
        res.emit('data', Buffer.from(body, 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const liveRes = await fetchLiveDesktopData(
      {
        port: 9000,
        companyName: 'KSPCB 01.04.22 TO 31.03.23',
        fromDate: '2022-04-01',
        toDate: '2022-04-30',
        parseInMain: true
      },
      bigMockTransport
    );

    expect(liveRes.success).toBe(true);
    expect(liveRes.xmlDocuments).toBeUndefined();
    expect(liveRes.parsedBundle).toBeTruthy();
    expect(liveRes.parsedBundle?.groups[0].name).toBe('Project Debtors');
    expect(liveRes.parsedBundle?.ledgers[0]).toMatchObject({
      name: 'KSPCB Fee A/c',
      openingBalancePaise: 200000,
      openingBalanceType: 'Cr',
      gstin: '29AABCK1234F1Z5'
    });
    expect(liveRes.parsedBundle?.vouchers.length).toBeGreaterThanOrEqual(1);

    const directNode = parseTallyXmlInNode(
      `<ENVELOPE><BODY><STOCKITEM NAME="Sand"><BASEUNITS>Ton</BASEUNITS><HSNDETAILS.LIST><HSNCODE>2505</HSNCODE></HSNDETAILS.LIST><GSTDETAILS.LIST><RATEDETAILS.LIST><GSTRATEDUTYHEAD>Integrated Tax</GSTRATEDUTYHEAD><GSTRATE>5</GSTRATE></RATEDETAILS.LIST></GSTDETAILS.LIST></STOCKITEM></BODY></ENVELOPE>`
    );
    expect(directNode.stockItems[0]).toMatchObject({ name: 'Sand', hsnCode: '2505', gstRatePercent: 5 });
  });
});
