import { 
  Company, 
  Ledger, 
  Voucher, 
  StockItem, 
  AccountGroup 
} from '../types';
import { paiseToRupees, rupeesToPaise, generateId } from '../utils/formatters';

/**
 * Generates official TallyPrime compatible XML <ENVELOPE> format
 */
export function exportToTallyXml(
  company: Company, 
  ledgers: Ledger[], 
  vouchers: Voucher[],
  stockItems: StockItem[]
): string {
  const sanitize = (str: string = '') => {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  const formatDateForTally = (isoDate: string) => {
    // Tally format: YYYYMMDD e.g. 20241105
    return isoDate ? isoDate.replace(/-/g, '') : '20240401';
  };

  let xml = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters and Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${sanitize(company.name)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
`;

  // 1. Export Ledgers
  for (const led of ledgers) {
    const opBalRupees = paiseToRupees(led.openingBalancePaise);
    // In Tally XML, Credit balance is positive, Debit balance is negative in OPENINGBALANCE tag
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

  // 2. Export Stock Items
  for (const item of stockItems) {
    xml += `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <STOCKITEM NAME="${sanitize(item.name)}" ACTION="Create">
            <NAME>${sanitize(item.name)}</NAME>
            <BASEUNITS>${sanitize(item.unitSymbol)}</BASEUNITS>
            <HSNCODE>${sanitize(item.hsnCode)}</HSNCODE>
            <GSTRATE>${item.gstRatePercent}</GSTRATE>
            <OPENINGBALANCE>${item.openingQty} ${sanitize(item.unitSymbol)}</OPENINGBALANCE>
            <OPENINGRATE>${paiseToRupees(item.openingRatePaise).toFixed(2)}/${sanitize(item.unitSymbol)}</OPENINGRATE>
            <OPENINGVALUE>-${paiseToRupees(item.openingValuePaise).toFixed(2)}</OPENINGVALUE>
          </STOCKITEM>
        </TALLYMESSAGE>
`;
  }

  // 3. Export Vouchers
  for (const vch of vouchers) {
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

    // Ledger entries: In Tally XML, Debit entries are negative (-amount), Credit entries are positive (+amount)
    for (const ent of vch.entries) {
      const amtRupees = paiseToRupees(ent.amountPaise);
      const tallyAmt = ent.type === 'Dr' ? -amtRupees : amtRupees;
      const isDeemedPositive = ent.type === 'Dr' ? 'Yes' : 'No';

      xml += `            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${sanitize(ent.ledgerName)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${isDeemedPositive}</ISDEEMEDPOSITIVE>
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

/**
 * Parses a TallyPrime <ENVELOPE> XML file and converts to LekhaPro format
 */
export function parseTallyXml(xmlString: string, companyId: string): TallyImportResult {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, 'text/xml');
  const logs: string[] = [];

  const parseError = xmlDoc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Invalid XML document: ' + parseError.textContent);
  }

  const newLedgers: Ledger[] = [];
  const newVouchers: Voucher[] = [];

  // Parse Ledgers
  const ledgerNodes = xmlDoc.getElementsByTagName('LEDGER');
  for (let i = 0; i < ledgerNodes.length; i++) {
    const node = ledgerNodes[i];
    const name = node.getAttribute('NAME') || node.getElementsByTagName('NAME')[0]?.textContent || `Ledger_${i}`;
    const parent = node.getElementsByTagName('PARENT')[0]?.textContent || 'Sundry Debtors';
    const opBalText = node.getElementsByTagName('OPENINGBALANCE')[0]?.textContent || '0';
    const gstin = node.getElementsByTagName('PARTYGSTIN')[0]?.textContent || '';
    const state = node.getElementsByTagName('STATENAME')[0]?.textContent || '';

    const opBalNum = parseFloat(opBalText) || 0;
    // In Tally, negative opening balance means Debit, positive means Credit
    const isDr = opBalNum < 0;
    const absBalPaise = rupeesToPaise(Math.abs(opBalNum));

    newLedgers.push({
      id: generateId('led_imported'),
      companyId,
      name,
      groupId: 'grp_sundry_debtors',
      groupName: parent,
      openingBalancePaise: absBalPaise,
      openingBalanceType: isDr ? 'Dr' : 'Cr',
      gstin: gstin || undefined,
      state: state || undefined
    });
  }
  logs.push(`Parsed ${newLedgers.length} ledgers from Tally XML.`);

  // Parse Vouchers
  const voucherNodes = xmlDoc.getElementsByTagName('VOUCHER');
  for (let i = 0; i < voucherNodes.length; i++) {
    const node = voucherNodes[i];
    const vchType = (node.getAttribute('VCHTYPE') || node.getElementsByTagName('VOUCHERTYPENAME')[0]?.textContent || 'Journal') as any;
    const dateRaw = node.getElementsByTagName('DATE')[0]?.textContent || '20240401';
    const vchNumber = node.getElementsByTagName('VOUCHERNUMBER')[0]?.textContent || `VCH-${i + 1}`;
    const narration = node.getElementsByTagName('NARRATION')[0]?.textContent || '';

    let formattedDate = '2024-04-01';
    if (dateRaw.length === 8) {
      formattedDate = `${dateRaw.substring(0, 4)}-${dateRaw.substring(4, 6)}-${dateRaw.substring(6, 8)}`;
    }

    const entriesList = node.getElementsByTagName('ALLLEDGERENTRIES.LIST');
    const entries: any[] = [];
    let totalAmtPaise = 0;

    for (let j = 0; j < entriesList.length; j++) {
      const entNode = entriesList[j];
      const ledName = entNode.getElementsByTagName('LEDGERNAME')[0]?.textContent || 'General Ledger';
      const amtText = entNode.getElementsByTagName('AMOUNT')[0]?.textContent || '0';
      const amtNum = parseFloat(amtText) || 0;

      const isDr = amtNum < 0;
      const amountPaise = rupeesToPaise(Math.abs(amtNum));

      entries.push({
        id: generateId('ve'),
        ledgerId: `imported_${ledName.replace(/\s+/g, '_')}`,
        ledgerName: ledName,
        type: isDr ? 'Dr' : 'Cr',
        amountPaise
      });

      if (isDr) {
        totalAmtPaise += amountPaise;
      }
    }

    newVouchers.push({
      id: generateId('vch_imported'),
      companyId,
      voucherNumber: vchNumber,
      voucherType: ['Contra', 'Payment', 'Receipt', 'Journal', 'Sales', 'Purchase'].includes(vchType) ? vchType : 'Journal',
      date: formattedDate,
      narration,
      entries,
      subtotalPaise: totalAmtPaise,
      cgstTotalPaise: 0,
      sgstTotalPaise: 0,
      igstTotalPaise: 0,
      roundOffPaise: 0,
      totalAmountPaise: totalAmtPaise,
      isInterState: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  logs.push(`Parsed ${newVouchers.length} vouchers from Tally XML.`);

  return {
    importedLedgersCount: newLedgers.length,
    importedVouchersCount: newVouchers.length,
    newLedgers,
    newVouchers,
    log: logs
  };
}

/**
 * Exports Day Book / Vouchers to CSV for Excel & CAs
 */
export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csvContent = [
    headers.join(','),
    ...rows.map(row => 
      row.map(val => {
        const str = String(val ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',')
    )
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
