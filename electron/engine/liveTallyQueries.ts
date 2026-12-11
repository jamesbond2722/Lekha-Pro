import {
  compactToIsoDate,
  computeFyEndFromStart,
  inferDatesFromCompanyName,
  toCompactDate,
  toTallyDateLiteral
} from './liveTallyDateHelpers';

export type { DateChunk } from './liveTallyDateHelpers';
export {
  buildAdaptiveChunksFromIndex,
  buildDateChunks,
  buildMonthlyDateChunks,
  compactToIsoDate,
  computeFyEndFromStart,
  inferDatesFromCompanyName,
  splitChunkInHalf,
  toCompactDate,
  toTallyDateLiteral
} from './liveTallyDateHelpers';

export interface LiveCompanyInfo {
  name: string;
  fromDate?: string;
  toDate?: string;
  booksFrom?: string;
  gstin?: string;
  state?: string;
  pan?: string;
}

export function validatePort(port?: number): number {
  const p = Number(port ?? 9000);
  if (!Number.isInteger(p) || p < 1 || p > 65535) {
    throw new Error('Port must be a valid number between 1 and 65535 (default is 9000).');
  }
  return p;
}

export function xmlEscape(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readTagValue(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}[^>]*>([^<]*)</${tagName}>`, 'i');
  const m = re.exec(block);
  return m ? m[1].replace(/&#\d+;/g, '').trim() : '';
}

export function buildPingXml(): string {
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>List of Companies</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="List of Companies" ISMODIFY="Yes"><FETCH>NAME</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function buildCompanyListXml(): string {
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>List of Companies</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="List of Companies" ISMODIFY="Yes"><FETCH>NAME,STARTINGFROM,BOOKSFROM,ENDINGAT,LASTVOUCHERDATE,MAILINGNAME,STATENAME,GSTREGISTRATIONNUMBER,INCOMETAXNUMBER</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function buildCompanyProfileXml(companyName?: string): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>LekhaCompanyProfile</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="LekhaCompanyProfile" ISMODIFY="No"><TYPE>Company</TYPE><FETCH>NAME,MAILINGNAME,ADDRESS,STATENAME,PINCODE,INCOMETAXNUMBER,GSTREGISTRATIONNUMBER,PHONENUMBER,MOBILENUMBER,EMAIL,STARTINGFROM,BOOKSFROM,ENDINGAT,LASTVOUCHERDATE</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function buildAllAccountsXml(companyName?: string): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>List of Accounts</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES></DESC></BODY></ENVELOPE>`;
}

export function buildInventoryCollectionXml(
  companyName: string | undefined,
  tallyObjectType: 'Unit' | 'StockGroup' | 'StockCategory' | 'Godown' | 'StockItem' | 'Group' | 'Ledger'
): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const colName = `Lekha${tallyObjectType}List`;
  const fetchLine =
    tallyObjectType === 'StockItem'
      ? '<FETCH>*, HSNDETAILS.*, GSTDETAILS.*, BATCHALLOCATIONS.*, OPENINGBALANCE, OPENINGRATE, OPENINGVALUE, BASEUNITS, PARENT</FETCH>'
      : '<NATIVEMETHOD>*</NATIVEMETHOD>';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>${colName}</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="${colName}" ISMODIFY="No"><TYPE>${tallyObjectType}</TYPE>${fetchLine}</COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function buildLedgerPrefixCollectionXml(
  companyName: string | undefined,
  filterId: string,
  formula: string
): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const colName = `LekhaLedger_${filterId}`;
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>${colName}</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="${colName}" ISMODIFY="No"><TYPE>Ledger</TYPE><NATIVEMETHOD>*</NATIVEMETHOD><FILTERS>${filterId}</FILTERS></COLLECTION><SYSTEM TYPE="Formulae" NAME="${filterId}">${formula}</SYSTEM></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function buildVoucherRegisterXml(companyName: string | undefined, fromIso?: string, toIso?: string): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const rangeTags =
    fromCompact && toCompact
      ? `<SVFROMDATE>${fromCompact}</SVFROMDATE><SVTODATE>${toCompact}</SVTODATE>`
      : '';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Voucher Register</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}${rangeTags}<EXPLODEFLAG>Yes</EXPLODEFLAG><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES></DESC></BODY></ENVELOPE>`;
}

export function buildDayBookXml(companyName: string | undefined, fromIso?: string, toIso?: string): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const rangeTags =
    fromCompact && toCompact
      ? `<SVFROMDATE>${fromCompact}</SVFROMDATE><SVTODATE>${toCompact}</SVTODATE>`
      : '';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Day Book</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}${rangeTags}<EXPLODEFLAG>Yes</EXPLODEFLAG><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES></DESC></BODY></ENVELOPE>`;
}

export function buildVoucherDateIndexXml(companyName?: string, fromIso?: string, toIso?: string): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const rangeTags = fromCompact && toCompact ? `<SVFROMDATE>${fromCompact}</SVFROMDATE><SVTODATE>${toCompact}</SVTODATE>` : '';
  const fromLit = toTallyDateLiteral(fromIso);
  const toLit = toTallyDateLiteral(toIso);
  const hasFilter = Boolean(fromLit && toLit);
  const filterTag = hasFilter ? '<FILTERS>LekhaIdxDateFilter</FILTERS>' : '';
  const formulaTag = hasFilter
    ? `<SYSTEM TYPE="Formulae" NAME="LekhaIdxDateFilter">$Date &gt;= $$Date:"${fromLit}" AND $Date &lt;= $$Date:"${toLit}"</SYSTEM>`
    : '';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>LekhaVoucherDateIdx</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}${rangeTags}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="LekhaVoucherDateIdx" ISMODIFY="No"><TYPE>Voucher</TYPE><FETCH>DATE</FETCH>${filterTag}</COLLECTION>${formulaTag}</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

const SLIM_VOUCHER_FETCH_FIELDS = [
  'DATE', 'EFFECTIVEDATE', 'VOUCHERTYPENAME', 'VOUCHERNUMBER', 'PARTYLEDGERNAME',
  'REFERENCE', 'NARRATION', 'GUID', 'ISCANCELLED', 'ISOPTIONAL',
  'ALLLEDGERENTRIES.LEDGERNAME', 'ALLLEDGERENTRIES.AMOUNT', 'ALLLEDGERENTRIES.ISDEEMEDPOSITIVE',
  'ALLLEDGERENTRIES.BILLALLOCATIONS.NAME', 'ALLLEDGERENTRIES.BILLALLOCATIONS.BILLTYPE', 'ALLLEDGERENTRIES.BILLALLOCATIONS.AMOUNT',
  'ALLINVENTORYENTRIES.STOCKITEMNAME', 'ALLINVENTORYENTRIES.GODOWNNAME',
  'ALLINVENTORYENTRIES.BILLEDQTY', 'ALLINVENTORYENTRIES.ACTUALQTY',
  'ALLINVENTORYENTRIES.RATE', 'ALLINVENTORYENTRIES.AMOUNT',
  'ALLINVENTORYENTRIES.RATEDETAILS.GSTRATEDUTYHEAD', 'ALLINVENTORYENTRIES.RATEDETAILS.GSTRATE',
  'ALLINVENTORYENTRIES.ACCOUNTINGALLOCATIONS.LEDGERNAME', 'ALLINVENTORYENTRIES.ACCOUNTINGALLOCATIONS.AMOUNT', 'ALLINVENTORYENTRIES.ACCOUNTINGALLOCATIONS.ISDEEMEDPOSITIVE',
  'ALLINVENTORYENTRIES.BATCHALLOCATIONS.GODOWNNAME', 'ALLINVENTORYENTRIES.BATCHALLOCATIONS.BATCHNAME', 'ALLINVENTORYENTRIES.BATCHALLOCATIONS.BILLEDQTY', 'ALLINVENTORYENTRIES.BATCHALLOCATIONS.AMOUNT'
].join(', ');

/**
 * Fast zero-formula voucher Collection query. Avoids Tally's slow <SYSTEM TYPE="Formulae"> scan,
 * returning all active vouchers across all 12 months cleanly in one slim pass (~26s for 3,000 vouchers).
 */
export function buildPeriodVouchersCollectionXml(
  companyName: string | undefined,
  fromIso?: string,
  toIso?: string
): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const rangeTags =
    fromCompact && toCompact
      ? `<SVFROMDATE>${fromCompact}</SVFROMDATE><SVTODATE>${toCompact}</SVTODATE>`
      : '';
  const colName = `LekhaPeriodVch_${Date.now() % 100000}`;
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>${colName}</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}${rangeTags}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="${colName}" ISMODIFY="No"><TYPE>Voucher</TYPE><FETCH>${SLIM_VOUCHER_FETCH_FIELDS}</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function buildVoucherCollectionXml(companyName: string | undefined, fromIso?: string, toIso?: string): string {
  const companyTag = companyName ? `<SVCURRENTCOMPANY>${xmlEscape(companyName)}</SVCURRENTCOMPANY>` : '';
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const rangeTags =
    fromCompact && toCompact
      ? `<SVFROMDATE>${fromCompact}</SVFROMDATE><SVTODATE>${toCompact}</SVTODATE>`
      : '';
  const fromLiteral = toTallyDateLiteral(fromIso);
  const toLiteral = toTallyDateLiteral(toIso);
  const hasFilter = Boolean(fromLiteral && toLiteral);
  const filterTag = hasFilter ? '<FILTERS>LekhaDateFilter</FILTERS>' : '';
  const formulaTag = hasFilter
    ? `<SYSTEM TYPE="Formulae" NAME="LekhaDateFilter">$Date &gt;= $$Date:"${fromLiteral}" AND $Date &lt;= $$Date:"${toLiteral}"</SYSTEM>`
    : '';
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>LekhaVoucherCol</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}${rangeTags}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="LekhaVoucherCol" ISMODIFY="No"><TYPE>Voucher</TYPE><FETCH>${SLIM_VOUCHER_FETCH_FIELDS}</FETCH>${filterTag}</COLLECTION>${formulaTag}</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
}

export function extractCompanyInfos(xml: string): LiveCompanyInfo[] {
  const map = new Map<string, LiveCompanyInfo>();
  const companyBlockRe = /<COMPANY\b([^>]*)>([\s\S]*?)<\/COMPANY>/gi;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = companyBlockRe.exec(xml)) !== null) {
    const attrs = blockMatch[1] || '';
    const body = blockMatch[2] || '';
    const attrNameMatch = /\bNAME="([^"]+)"/i.exec(attrs);
    const name = (attrNameMatch?.[1] || readTagValue(body, 'NAME') || readTagValue(body, 'SVCURRENTCOMPANY')).trim();
    if (!name) continue;
    const cleanName = name.replace(/&#\d+;/g, '').trim();
    const startingFrom = compactToIsoDate(readTagValue(body, 'STARTINGFROM'));
    const booksFrom = compactToIsoDate(readTagValue(body, 'BOOKSFROM'));
    const endingAt = compactToIsoDate(readTagValue(body, 'ENDINGAT'));
    const lastVoucherDate = compactToIsoDate(readTagValue(body, 'LASTVOUCHERDATE'));
    const inferred = inferDatesFromCompanyName(cleanName);
    const fromDate = startingFrom || booksFrom || inferred.fromDate;
    const computedEnd = fromDate ? computeFyEndFromStart(fromDate) : undefined;
    let toDate = endingAt || inferred.toDate || computedEnd;
    if (!endingAt && lastVoucherDate && (!toDate || lastVoucherDate > toDate)) {
      toDate = lastVoucherDate;
    }

    map.set(cleanName.toLowerCase(), {
      name: cleanName,
      fromDate,
      toDate,
      booksFrom: booksFrom || fromDate,
      gstin: readTagValue(body, 'GSTREGISTRATIONNUMBER') || undefined,
      state: readTagValue(body, 'STATENAME') || undefined,
      pan: readTagValue(body, 'INCOMETAXNUMBER') || undefined
    });
  }

  if (map.size === 0) {
    const fallbackPatterns = [
      /<COMPANYNAME[^>]*>([^<]+)<\/COMPANYNAME>/gi,
      /<NAME[^>]*>([^<]+)<\/NAME>/gi,
      /<SVCURRENTCOMPANY[^>]*>([^<]+)<\/SVCURRENTCOMPANY>/gi
    ];
    for (const re of fallbackPatterns) {
      let m: RegExpExecArray | null;
      while ((m = re.exec(xml)) !== null) {
        const cleanName = m[1].replace(/&#\d+;/g, '').trim();
        if (!cleanName || map.has(cleanName.toLowerCase())) continue;
        const inferred = inferDatesFromCompanyName(cleanName);
        map.set(cleanName.toLowerCase(), {
          name: cleanName,
          fromDate: inferred.fromDate,
          toDate: inferred.toDate || (inferred.fromDate ? computeFyEndFromStart(inferred.fromDate) : undefined),
          booksFrom: inferred.fromDate
        });
      }
    }
  }

  return Array.from(map.values());
}
