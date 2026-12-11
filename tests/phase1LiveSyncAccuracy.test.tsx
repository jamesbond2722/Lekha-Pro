// @vitest-environment jsdom
import React from 'react';
import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  buildInventoryCollectionXml,
  buildVoucherCollectionXml,
  extractCompanyInfos
} from '../electron/engine/liveTallyQueries';
import { fetchVoucherChunkRecursive, inspectVoucherDatesInRange } from '../electron/engine/liveTallyTransport';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { finalizeParsedBundle } from '../src/services/tallyBundleMerger';
import { LiveConnectorPanel } from '../src/components/utilities/LiveConnectorPanel';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 1: Direct Live Sync (Port 9000) Accuracy & Pre-Import Fidelity', () => {
  it('queries slim date-filtered LekhaVoucherCol first (without wildcard bloat) and splits on CHUNK_TOO_LARGE instead of dropping months', async () => {
    const requestedIds: string[] = [];
    let sawWildcard = false;
    const mockTransport = ((_opts: any, cb: (res: any) => void) => {
      let sentXml = '';
      const req: any = new EventEmitter();
      req.write = (c: string) => {
        sentXml += String(c);
      };
      req.destroy = vi.fn();
      req.end = () => {
        if (sentXml.includes('ALLLEDGERENTRIES.*')) sawWildcard = true;
        if (sentXml.includes('<ID>LekhaVoucherCol</ID>')) {
          requestedIds.push('LekhaVoucherCol');
          // Full month throws CHUNK_TOO_LARGE -> must NOT be swallowed as 0 vouchers; must split into Part 1 & Part 2!
          if (sentXml.includes('20250401') && sentXml.includes('20250430')) {
            setTimeout(() => req.emit('error', new Error('CHUNK_TOO_LARGE: Response exceeded limit')), 0);
            return;
          }
          const res: any = new EventEmitter();
          cb(res);
          const vDate = sentXml.includes('20250401') ? '20250402' : '20250420';
          const vNum = sentXml.includes('20250401') ? '1' : '2';
          const body = `<ENVELOPE><BODY><DATA><COLLECTION><VOUCHER VCHTYPE="Sales"><DATE>${vDate}</DATE><VOUCHERNUMBER>${vNum}</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-2602</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>Sales</LEDGERNAME><AMOUNT>2602</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></COLLECTION></DATA></BODY></ENVELOPE>`;
          res.emit('data', Buffer.from(body, 'utf8'));
          res.emit('end');
          return;
        }
        const res: any = new EventEmitter();
        cb(res);
        res.emit('data', Buffer.from('<ENVELOPE><BODY><DATA/></BODY></ENVELOPE>', 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const docs = await fetchVoucherChunkRecursive(
      9000,
      'M.S.AGENCIES - (from 1-Apr-25)',
      { fromIso: '2025-04-01', toIso: '2025-04-30', label: 'Apr 2025' },
      5000,
      mockTransport
    );

    expect(sawWildcard).toBe(false);
    expect(requestedIds).toEqual(['LekhaVoucherCol', 'LekhaVoucherCol', 'LekhaVoucherCol']);
    expect(docs).toHaveLength(2);
    expect(docs[0].xml).toContain('<DATE>20250402</DATE>');
    expect(docs[1].xml).toContain('<DATE>20250420</DATE>');
  });

  it('returns empty docs when every endpoint returns only out-of-range vouchers', async () => {
    const mockTransport = ((_opts: any, cb: (res: any) => void) => {
      const req: any = new EventEmitter();
      req.write = vi.fn();
      req.destroy = vi.fn();
      req.end = () => {
        const res: any = new EventEmitter();
        cb(res);
        const body = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><VOUCHER VCHTYPE="Sales"><DATE>20260331</DATE><VOUCHERNUMBER>S-1610</VOUCHERNUMBER></VOUCHER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
        res.emit('data', Buffer.from(body, 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const docs = await fetchVoucherChunkRecursive(
      9000,
      'M.S.AGENCIES - (from 1-Apr-25)',
      { fromIso: '2025-04-01', toIso: '2025-04-30', label: 'Apr 2025' },
      5000,
      mockTransport
    );
    expect(docs).toEqual([]);

    const check = inspectVoucherDatesInRange('<VOUCHER><DATE>1-Apr-2025</DATE></VOUCHER>', '2025-04-01', '2025-04-30');
    expect(check).toEqual({ total: 1, inRange: 1, outOfRange: 0 });
  });

  it('includes LekhaDateFilter, nested allocations, and StockItem BATCHALLOCATIONS in XML queries', () => {
    const vColXml = buildVoucherCollectionXml('M.S.AGENCIES', '2025-04-01', '2025-04-30');
    expect(vColXml).toContain('<FILTERS>LekhaDateFilter</FILTERS>');
    expect(vColXml).toContain('$$Date:"1-Apr-2025"');
    expect(vColXml).toContain('$$Date:"30-Apr-2025"');
    expect(vColXml).toContain('ACCOUNTINGALLOCATIONS.LEDGERNAME');
    expect(vColXml).toContain('BILLALLOCATIONS.NAME');
    expect(vColXml).toContain('BATCHALLOCATIONS.GODOWNNAME');

    const stockXml = buildInventoryCollectionXml('M.S.AGENCIES', 'StockItem');
    expect(stockXml).toContain('BATCHALLOCATIONS.*');

    const infos = extractCompanyInfos(`
      <ENVELOPE><BODY><DATA><COLLECTION>
        <COMPANY NAME="M.S.AGENCIES - (from 1-Apr-25)">
          <STARTINGFROM>20250401</STARTINGFROM>
          <LASTVOUCHERDATE>20260515</LASTVOUCHERDATE>
        </COMPANY>
      </COLLECTION></DATA></BODY></ENVELOPE>
    `);
    expect(infos[0]).toMatchObject({ fromDate: '2025-04-01', toDate: '2026-05-15' });
  });

  it('reports net opening difference after Opening Stock instead of full raw Cr-Dr gap', () => {
    const bundle = finalizeParsedBundle({
      companyName: 'M.S.AGENCIES - (from 1-Apr-25)',
      groups: [],
      units: [],
      stockGroups: [],
      godowns: [],
      ledgers: [
        { name: 'Cash', parent: 'Cash-in-Hand', openingBalancePaise: 664905881, openingBalanceType: 'Dr' },
        { name: 'Capital', parent: 'Capital Account', openingBalancePaise: 1186600877, openingBalanceType: 'Cr' }
      ],
      stockItems: [
        {
          name: 'Pipe',
          unitSymbol: 'PCS',
          openingQtyMilli: 100000,
          openingRatePaise: 5211218,
          openingValuePaise: 521121780
        }
      ],
      vouchers: [],
      logs: []
    });

    expect(bundle.warnings.some((w) => w.includes('52,11,217.80') && w.includes('5,732.16'))).toBe(true);
    expect(bundle.warnings.some((w) => w.includes('52,16,949.96'))).toBe(false);
  });

  it('logs parsed unit, stock group, godown, and profile counts accurately', () => {
    const unitBundle = parseTallyXmlInNode(
      '<ENVELOPE><BODY><DATA><COLLECTION><UNIT NAME="PCS"><FORMALNAME>Pieces</FORMALNAME></UNIT></COLLECTION></DATA></BODY></ENVELOPE>',
      'Units of Measure'
    );
    expect(unitBundle.logs[0]).toBe('Parsed Units of Measure: 1 units.');

    const profileBundle = parseTallyXmlInNode(
      '<ENVELOPE><BODY><DATA><COLLECTION><COMPANY NAME="M.S.AGENCIES"><STARTINGFROM>20250401</STARTINGFROM></COMPANY></COLLECTION></DATA></BODY></ENVELOPE>',
      'Company Profile'
    );
    expect(profileBundle.logs[0]).toBe('Parsed Company Profile: company profile.');
  });

  it('starts LiveConnectorPanel with blank From/To dates so another open company FY is not leaked', () => {
    render(
      <LiveConnectorPanel
        defaultFromDate="2026-04-01"
        defaultToDate="2027-03-31"
        onBundleReady={vi.fn()}
        onError={vi.fn()}
      />
    );
    expect((screen.getByLabelText(/From Date/i) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/To Date/i) as HTMLInputElement).value).toBe('');
  });

  it('aborts hung sockets with hard deadline timer and supports cancellation during chunked pulls', async () => {
    const { postLoopbackXml } = await import('../electron/engine/liveTallyTransport');
    const { fetchLiveDesktopData } = await import('../electron/engine/liveTallyConnector');
    const { EventEmitter } = await import('events');

    const silentTransport: any = () => {
      const req: any = new EventEmitter();
      req.write = () => {};
      req.end = () => {};
      req.destroy = () => {};
      return req;
    };

    await expect(
      postLoopbackXml(9000, '<ENVELOPE />', 50, silentTransport)
    ).rejects.toThrow(/Timed out/i);

    const res = await fetchLiveDesktopData(
      {
        port: 9000,
        companyName: 'M.S.AGENCIES',
        fromDate: '2025-04-01',
        toDate: '2026-03-31',
        timeoutMs: 50,
        isAborted: () => true
      },
      silentTransport
    );
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/cancelled/i);
  });

  it('builds count-capped active date chunks from lightweight voucher date index and skips empty weeks', async () => {
    const { buildAdaptiveChunksFromIndex } = await import('../electron/engine/liveTallyDateHelpers');
    const indexXml = `
      <ENVELOPE><BODY><DATA><COLLECTION>
        ${'<VOUCHER><DATE>20250402</DATE></VOUCHER>'.repeat(40)}
        ${'<VOUCHER><DATE>20250405</DATE></VOUCHER>'.repeat(30)}
        ${'<VOUCHER><DATE>20250610</DATE></VOUCHER>'.repeat(5)}
      </COLLECTION></DATA></BODY></ENVELOPE>
    `;
    const { chunks, indexedTotal } = buildAdaptiveChunksFromIndex(indexXml, '2025-04-01', '2026-03-31', 60, 7);
    expect(indexedTotal).toBe(75);
    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toMatchObject({ fromIso: '2025-04-02', toIso: '2025-04-02' });
    expect(chunks[1]).toMatchObject({ fromIso: '2025-04-05', toIso: '2025-04-05' });
    expect(chunks[2]).toMatchObject({ fromIso: '2025-06-10', toIso: '2025-06-10' });
  });

  it('preserves inventory-only vouchers (Stock Journal / Delivery Note) that have stock lines without ledger entries', () => {
    const invOnlyXml = `<ENVELOPE><BODY><DATA><COLLECTION>
      <VOUCHER VCHTYPE="Stock Journal">
        <DATE>20250410</DATE>
        <VOUCHERNUMBER>SJ-1</VOUCHERNUMBER>
        <ALLINVENTORYENTRIES.LIST>
          <STOCKITEMNAME>Widget A</STOCKITEMNAME>
          <BILLEDQTY>5 Nos</BILLEDQTY>
          <RATE>100.00/Nos</RATE>
          <AMOUNT>-500.00</AMOUNT>
        </ALLINVENTORYENTRIES.LIST>
      </VOUCHER>
    </COLLECTION></DATA></BODY></ENVELOPE>`;
    const parsed = parseTallyXmlInNode(invOnlyXml, 'Apr 2025');
    expect(parsed.vouchers).toHaveLength(1);
    expect(parsed.vouchers[0].inventoryEntries).toHaveLength(1);
  });

  it('routes TallyGate requests strictly sequentially, drains after timeout, and ignores CMPINFO voucher header', async () => {
    const { TallyGate } = await import('../electron/engine/tallyGate');
    const { countVouchersInXml } = await import('../electron/engine/liveTallyTransport');

    expect(
      countVouchersInXml('<ENVELOPE><HEADER><CMPINFO><VOUCHER>0</VOUCHER></CMPINFO></HEADER><BODY><DATA><COLLECTION/></DATA></BODY></ENVELOPE>')
    ).toBe(0);

    const log: string[] = [];
    let reqNum = 0;
    const mockTransport: any = (_opts: any, cb: (res: any) => void) => {
      let sent = '';
      const req: any = new EventEmitter();
      req.write = (c: any) => { sent += String(c); };
      req.destroy = vi.fn();
      req.end = () => {
        reqNum += 1;
        const myNum = reqNum;
        if (sent.includes('List of Companies')) {
          log.push('ping');
          const res: any = new EventEmitter();
          cb(res);
          res.emit('data', Buffer.from('<ENVELOPE><COMPANY NAME="M.S.AGENCIES"/></ENVELOPE>'));
          res.emit('end');
          return;
        }
        if (myNum === 1) {
          log.push('req1-timeout');
          return; // never responds -> triggers hard timeout + needsDrain
        }
        log.push('req2-ok');
        const res: any = new EventEmitter();
        cb(res);
        res.emit('data', Buffer.from('<ENVELOPE><COLLECTION><VOUCHER><DATE>20250401</DATE></VOUCHER></COLLECTION></ENVELOPE>'));
        res.emit('end');
      };
      return req;
    };

    const gate = new TallyGate({
      port: 9000,
      transport: mockTransport,
      softTimeoutMs: 15,
      hardTimeoutMs: 40,
      idleMaxWaitMs: 500,
      minGapMs: 1
    });

    await expect(gate.request('<ENVELOPE>SLOW</ENVELOPE>', 'slow-batch')).rejects.toThrow(/Timed out/i);
    const second = await gate.request('<ENVELOPE>NEXT</ENVELOPE>', 'next-batch');
    expect(second.text).toContain('20250401');
    expect(log).toEqual(['req1-timeout', 'ping', 'req2-ok']);
  });
});
