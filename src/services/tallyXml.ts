import { Company, Ledger, Voucher, StockItem } from '../types';
import { paiseToRupees, generateId } from '../utils/formatters';
import { parseTallyXmlDocument } from './tallyXmlParser';
import { consumeStudioCapture } from '../utils/customExportEngine';
import { saveTextFileWithPicker } from '../utils/fileSaveHelper';
import type { ExportCellType } from '../shared/exportColumnTypes';
import type { XlsxRowKind } from '../utils/xlsxWriter';

export interface TallyExportOptions {
  scope?: 'all' | 'masters' | 'period';
  fromDate?: string;
  toDate?: string;
}

/**
 * Generates TallyPrime compatible XML <ENVELOPE> format with optional FY/period scope.
 */
export function exportToTallyXml(
  company: Company,
  ledgers: Ledger[],
  vouchers: Voucher[],
  stockItems: StockItem[],
  options: TallyExportOptions = {}
): string {
  const scope = options.scope || 'all';
  const sanitize = (str = '') =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const formatDateForTally = (isoDate: string) =>
    isoDate ? isoDate.slice(0, 10).replace(/-/g, '') : '20240401';

  const filteredVouchers =
    scope === 'masters'
      ? []
      : scope === 'period' && (options.fromDate || options.toDate)
        ? vouchers.filter((v) => {
            if (options.fromDate && v.date < options.fromDate) return false;
            if (options.toDate && v.date > options.toDate) return false;
            return true;
          })
        : vouchers;

  const reportName =
    scope === 'masters' ? 'All Masters' : scope === 'period' ? 'Period Vouchers and Masters' : 'All Masters and Vouchers';

  let xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>${reportName}</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${sanitize(company.name)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
`;

  for (const led of ledgers) {
    const opBalRupees = paiseToRupees(led.openingBalancePaise);
    const tallyBal = led.openingBalanceType === 'Dr' ? -opBalRupees : opBalRupees;
    xml += `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <LEDGER NAME="${sanitize(led.name)}" ACTION="Create">
            <NAME>${sanitize(led.name)}</NAME>
            <PARENT>${sanitize(led.groupName || 'Suspense A/c')}</PARENT>
            <OPENINGBALANCE>${tallyBal !== 0 ? tallyBal.toFixed(2) : '0'}</OPENINGBALANCE>
            ${led.gstin ? `<PARTYGSTIN>${sanitize(led.gstin)}</PARTYGSTIN>` : ''}
            ${led.state ? `<STATENAME>${sanitize(led.state)}</STATENAME>` : ''}
            ${led.address ? `<ADDRESS>${sanitize(led.address)}</ADDRESS>` : ''}
          </LEDGER>
        </TALLYMESSAGE>
`;
  }

  for (const item of stockItems) {
    xml += `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <STOCKITEM NAME="${sanitize(item.name)}" ACTION="Create">
            <NAME>${sanitize(item.name)}</NAME>
            <BASEUNITS>${sanitize(item.unitSymbol)}</BASEUNITS>
            <HSNCODE>${sanitize(item.hsnCode)}</HSNCODE>
            <GSTRATE>${item.gstRatePercent}</GSTRATE>
            <OPENINGBALANCE>${((item.openingQtyMilli ?? (item.openingQty || 0) * 1000) / 1000).toFixed(3)} ${sanitize(item.unitSymbol)}</OPENINGBALANCE>
            <OPENINGRATE>${paiseToRupees(item.openingRatePaise).toFixed(2)}/${sanitize(item.unitSymbol)}</OPENINGRATE>
            <OPENINGVALUE>-${paiseToRupees(item.openingValuePaise).toFixed(2)}</OPENINGVALUE>
          </STOCKITEM>
        </TALLYMESSAGE>
`;
  }

  for (const vch of filteredVouchers) {
    const tallyDate = formatDateForTally(vch.date);
    xml += `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="${sanitize(vch.voucherType)}" ACTION="Create">
            <DATE>${tallyDate}</DATE>
            <EFFECTIVEDATE>${tallyDate}</EFFECTIVEDATE>
            <VOUCHERTYPENAME>${sanitize(vch.voucherType)}</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${sanitize(vch.voucherNumber)}</VOUCHERNUMBER>
            ${vch.referenceNo ? `<REFERENCE>${sanitize(vch.referenceNo)}</REFERENCE>` : ''}
            <NARRATION>${sanitize(vch.narration)}</NARRATION>
`;
    for (const ent of vch.entries) {
      const amtRupees = paiseToRupees(ent.amountPaise);
      const tallyAmt = ent.type === 'Dr' ? -amtRupees : amtRupees;
      xml += `            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${sanitize(ent.ledgerName)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${ent.type === 'Dr' ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${tallyAmt.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
`;
    }
    xml += `          </VOUCHER>
        </TALLYMESSAGE>
`;
  }

  xml += `      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
  return xml;
}

export interface TallyImportResult {
  importedLedgersCount: number;
  importedVouchersCount: number;
  newLedgers: Ledger[];
  newVouchers: Voucher[];
  log: string[];
}

export function parseTallyXml(xmlString: string, companyId: string): TallyImportResult {
  const bundle = parseTallyXmlDocument(xmlString);
  const newLedgers: Ledger[] = bundle.ledgers.map((l) => ({
    id: generateId('led_imported'),
    companyId,
    name: l.name,
    alias: l.alias,
    groupId: 'grp_suspense_a_c',
    groupName: l.parent,
    openingBalancePaise: l.openingBalancePaise,
    openingBalanceType: l.openingBalanceType,
    gstin: l.gstin,
    state: l.state,
    address: l.address
  }));

  const newVouchers: Voucher[] = bundle.vouchers.map((v) => ({
    id: generateId('vch_imported'),
    companyId,
    voucherNumber: v.voucherNumber,
    voucherType: v.voucherType as any,
    date: v.date,
    referenceNo: v.referenceNo,
    partyName: v.partyLedgerName,
    narration: v.narration,
    isCancelled: v.isCancelled,
    entries: v.entries.map((e) => ({
      id: generateId('ve'),
      ledgerId: `imported_${e.ledgerName.replace(/\s+/g, '_')}`,
      ledgerName: e.ledgerName,
      type: e.type,
      amountPaise: e.amountPaise
    })),
    subtotalPaise: v.totalAmountPaise,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: v.totalAmountPaise,
    isInterState: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

  return {
    importedLedgersCount: newLedgers.length,
    importedVouchersCount: newVouchers.length,
    newLedgers,
    newVouchers,
    log: bundle.logs
  };
}

/**
 * Exports Day Book / Vouchers to CSV for Excel & CAs
 */
export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
  extras?: { columnTypes?: ExportCellType[]; rowKinds?: XlsxRowKind[] }
): void {
  if (consumeStudioCapture(filename, headers, rows, extras)) {
    return;
  }
  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      row
        .map((val) => {
          const str = String(val ?? '');
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(',')
    )
  ].join('\r\n');

  void saveTextFileWithPicker({
    suggestedFileName: filename,
    content: '\uFEFF' + csvContent,
    category: 'reports',
    mimeType: 'text/csv;charset=utf-8;',
    title: 'Save CSV Report',
    filters: [{ name: 'CSV Files (*.csv)', extensions: ['csv'] }]
  });
}
