// @vitest-environment jsdom
import React from 'react';
import * as zlib from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { parseXlsxWorkbookBuffer, readZipEntries } from '../electron/engine/xlsxReader';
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
  delete (window as any).lekhaDb;
  vi.clearAllMocks();
});

function buildTestZip(entries: Array<{ name: string; content: string }>, zeroLocalSizes = false): Buffer {
  const localChunks: Buffer[] = [];
  const cdChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const raw = Buffer.from(entry.content, 'utf8');
    const compressed = zlib.deflateRawSync(raw);

    const lh = Buffer.alloc(30 + nameBuf.length);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(zeroLocalSizes ? 0x0008 : 0, 6);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(zeroLocalSizes ? 0 : compressed.length, 18);
    lh.writeUInt32LE(zeroLocalSizes ? 0 : raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(lh, 30);
    localChunks.push(lh, compressed);

    const cd = Buffer.alloc(46 + nameBuf.length);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(zeroLocalSizes ? 0x0008 : 0, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(compressed.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    nameBuf.copy(cd, 46);
    cdChunks.push(cd);

    offset += lh.length + compressed.length;
  }

  const cdBuf = Buffer.concat(cdChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localChunks, cdBuf, eocd]);
}

function buildSampleWorkbookBuffer(): Buffer {
  return buildTestZip(
    [
      {
        name: 'xl/workbook.xml',
        content: `<workbook><sheets><sheet name="Parties" sheetId="1" r:id="rId1"/><sheet name="Sales" sheetId="2" r:id="rId2"/></sheets></workbook>`
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        content: `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>`
      },
      {
        name: 'xl/sharedStrings.xml',
        content: `<sst><si><t>Party Name</t></si><si><t>Group</t></si><si><t>Opening Balance</t></si><si><t>Kiran Traders</t></si><si><t>Sundry Debtors</t></si><si><t>Date</t></si><si><t>Bill No</t></si><si><t>Total</t></si></sst>`
      },
      {
        name: 'xl/styles.xml',
        content: `<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        content: `<worksheet><sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>
          <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2"><v>15000</v></c></row>
          <row r="3"><c r="A3" t="inlineStr"><is><t>Mehta Distributors</t></is></c><c r="B3" t="inlineStr"><is><t>Sundry Creditors</t></is></c><c r="C3"><v>-8200</v></c></row>
        </sheetData></worksheet>`
      },
      {
        name: 'xl/worksheets/sheet2.xml',
        content: `<worksheet><sheetData>
          <row r="1"><c r="A1" t="s"><v>5</v></c><c r="B1" t="s"><v>6</v></c><c r="C1" t="s"><v>0</v></c><c r="D1" t="s"><v>7</v></c></row>
          <row r="2"><c r="A2" s="1"><v>46113</v></c><c r="B2" t="inlineStr"><is><t>INV-201</t></is></c><c r="C2" t="s"><v>3</v></c><c r="D2"><v>11800</v></c></row>
        </sheetData></worksheet>`
      }
    ],
    true
  );
}

describe('Option B: Dependency-free XLSX Workbook Reader & Migration UI', () => {
  it('readZipEntries parses Central Directory even with zero local sizes and rejects OLE2 .xls', () => {
    const zip = buildSampleWorkbookBuffer();
    const entries = readZipEntries(zip);
    expect(entries.has('xl/workbook.xml')).toBe(true);
    expect(entries.has('xl/worksheets/sheet1.xml')).toBe(true);

    const legacyXls = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(() => readZipEntries(legacyXls)).toThrow(/97-2003 \(\.xls\)/i);
  });

  it('parseXlsxWorkbookBuffer decodes multi-sheet workbooks, shared strings, dates, and blocks encrypted files', () => {
    const parsed = parseXlsxWorkbookBuffer(buildSampleWorkbookBuffer());
    expect(parsed.success).toBe(true);
    expect(parsed.sheets).toHaveLength(2);
    expect(parsed.sheets[0].name).toBe('Parties');
    expect(parsed.sheets[0].rows[0]).toEqual(['Kiran Traders', 'Sundry Debtors', '15000']);
    expect(parsed.sheets[0].rows[1]).toEqual(['Mehta Distributors', 'Sundry Creditors', '-8200']);
    expect(parsed.sheets[1].name).toBe('Sales');
    expect(parsed.sheets[1].rows[0]).toEqual(['2026-04-01', 'INV-201', 'Kiran Traders', '11800']);

    const encrypted = buildTestZip([{ name: 'EncryptionInfo', content: 'locked' }]);
    const blocked = parseXlsxWorkbookBuffer(encrypted);
    expect(blocked.success).toBe(false);
    expect(blocked.error).toMatch(/password-protected/i);
  });

  it('uploads an .xlsx workbook in TallyMigrationView, switches worksheets, previews, and imports cleanly', async () => {
    const mockImport = vi.fn().mockResolvedValue({
      success: true,
      groupsCreated: 0,
      unitsCreated: 0,
      stockGroupsCreated: 0,
      godownsCreated: 0,
      ledgersImported: 2,
      stockItemsImported: 0,
      vouchersImported: 1,
      vouchersSkippedDuplicate: 0,
      vouchersSkippedUnbalanced: 0,
      detectedYears: [],
      warnings: []
    });
    const mockParseXlsx = vi.fn(async (_fileName: string, bytes: Uint8Array) =>
      parseXlsxWorkbookBuffer(Buffer.from(bytes))
    );
    (window as any).lekhaDb = {
      parseXlsxFile: mockParseXlsx,
      importTallyBundle: mockImport
    };

    const { container } = render(<TallyMigrationView />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput.getAttribute('accept')).toContain('.xlsx');

    const xlsxBytes = buildSampleWorkbookBuffer();
    const fakeXlsxFile = new File([xlsxBytes], 'migration_data.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    Object.defineProperty(fakeXlsxFile, 'arrayBuffer', {
      value: async () => xlsxBytes.buffer.slice(xlsxBytes.byteOffset, xlsxBytes.byteOffset + xlsxBytes.byteLength)
    });

    fireEvent.change(fileInput, { target: { files: [fakeXlsxFile] } });

    await waitFor(
      () => {
        expect(mockParseXlsx).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText('Excel worksheet')).toBeTruthy();
      },
      { timeout: 5000 }
    );

    fireEvent.click(screen.getByRole('button', { name: /Analyze & Preview Import/i }));

    await waitFor(() => {
      expect(screen.getByText(/Analyzed Spreadsheet \(ledgers\)/i)).toBeTruthy();
    }, { timeout: 5000 });

    fireEvent.change(screen.getByLabelText('Excel worksheet'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: /3\. Sales \/ Purchase Bills/i }));
    fireEvent.click(screen.getByRole('button', { name: /Analyze & Preview Import/i }));

    await waitFor(() => {
      expect(screen.getByText(/Analyzed Spreadsheet \(vouchers\)/i)).toBeTruthy();
    }, { timeout: 5000 });

    fireEvent.click(screen.getByRole('button', { name: /Import All Analyzed Data Now/i }));

    await waitFor(() => {
      expect(mockImport).toHaveBeenCalledTimes(1);
      expect(mockImport.mock.calls[0][0].vouchers[0].date).toBe('2026-04-01');
      expect(mockImport.mock.calls[0][0].vouchers[0].voucherNumber).toBe('INV-201');
    }, { timeout: 5000 });
  });
});
