# TallyPrime Port 9000 Live Sync — Problem Analysis & Complete Source Code

> **Purpose of this document:** Share with another AI / Tally TDL expert to diagnose why TallyPrime (`localhost:9000`) freezes or times out on some months and misses vouchers (1,281 pulled out of 2,960 total in Tally), and design a fast, smooth, non-freezing monthly XML/TDL export strategy.

---

## 1. Symptoms & Problem Description

- **Environment:** Offline Windows desktop accounting app (**LekhaPro**, Electron + Node.js + TypeScript + SQLite) connecting directly to **TallyPrime XML Server on `http://127.0.0.1:9000`**.
- **Test Company:** `"M.S.AGENCIES - (from 1-Apr-25)"` (~**2,960 vouchers** in FY `2025-04-01` to `2026-03-31`, ~150 ledgers, 836 stock items).
- **Problems Observed by User:**
  1. **Incomplete voucher transfer (1,281 of 2,960):** In the full-year run, **6 months succeeded** (`May: 264`, `Jul: 253`, `Oct: 285`, `Dec: 232`, `Jan: 207`, `Mar: 30` = ~1,281 vouchers) while **6 months came back as `0`** (`Apr`, `Jun`, `Aug`, `Sep`, `Nov`, `Feb`).
  2. **TallyPrime freezes:** Sending repeated or heavy XML requests on Port 9000 locks up TallyPrime's single-threaded UI (`CPU busy` / unresponsive).
  3. **Slow / Timing out:** Requests frequently hit timeout (`"The accounting software on port 9000 took too long to reply for a full period."`), especially when fallback TDL Collection queries run or when batch options are changed.

---

## 2. Live Diagnostic Facts Measured Directly Against `127.0.0.1:9000`

We ran direct Node HTTP probes (`POST http://127.0.0.1:9000`) against the user's open TallyPrime instance (`"M.S.AGENCIES - (from 1-Apr-25)"`):

1. **`List of Companies`:** Responded in **28 ms** (`NAME="M.S.AGENCIES - (from 1-Apr-25)"`).
2. **All Masters (`List of Accounts`, `Unit`, `StockGroup`, `Godown`, `StockItem`):** Pulled cleanly (**29 groups, 150 ledgers, 10 units, 10 stock groups, 1 godown, 836 stock items**).
3. **`<TYPE>Data</TYPE><ID>Day Book</ID>` ignores date filters:**
   - Tested with `<SVFROMDATE>20250401</SVFROMDATE><SVTODATE>20250430</SVTODATE>`, `"1-Apr-2025"`..`"30-Apr-2025"`, `<SVFROMDATE TYPE="Date">`, with `<EXPLODEFLAG>Yes</EXPLODEFLAG>` and without `EXPLODEFLAG`, across Apr/May/Jun/Aug/Feb:
   - **Result every single time:** Returned `4,079,467` bytes (`~4.08 MB`) in `1,272–1,830 ms` containing **ONLY 30 vouchers all dated `20260331`** (the last active voucher date / Period end!). So `Day Book` completely ignored `<SVFROMDATE>`/`<SVTODATE>` on this TallyPrime setup!
4. **`<TYPE>Collection</TYPE><ID>LekhaVoucherCol</ID>` with `<TYPE>Voucher</TYPE>` + `<SYSTEM TYPE="Formulae" NAME="LekhaDateFilter">`:**
   - Even with slim explicit `<FETCH>` fields (no `.*` wildcards), querying `1-Apr-2025`..`30-Apr-2025` hit **`HARD_TIMEOUT` (> 30s–45s)** and caused TallyPrime to hang/freeze!
   - Why some months worked earlier when timeout was 90s while others returned 0: Tally's TDL `<SYSTEM TYPE="Formulae">` evaluates `$Date >= ... AND $Date <= ...` across the company object store on every query, taking 30–120+ seconds per month. Any month over timeout failed inside `tryOptionalXml` (previously swallowed as `0`) or timed out the whole sync!
   - Destroying an HTTP client socket on timeout (`req.destroy()`) does **not** abort the XML request inside TallyPrime's single-threaded XML server, so retries queue up behind stuck work and freeze TallyPrime even harder.

---

## 3. Specific Questions for Second-Opinion AI / Tally TDL Expert

1. What is the **fastest native TallyPrime XML / TDL query** to fetch **one month of `<VOUCHER>` XML at a time** (e.g. `Apr 2025`, `May 2025`, ..., `Mar 2026`) **without**:
   - `Day Book` ignoring `<SVFROMDATE>` / `<SVTODATE>` (why did `Day Book` return only `20260331` — is there a missing static variable like `<SVCURRENTDATE>`, `<DSPSHOWMONTH>`, `<ISDAYBOOK>`, or `DayBook` Collection modification?), AND
   - `<TYPE>Collection</TYPE>` hanging for >30–90s per month on `$Date >= $$Date:...` formula scans (should we use **native `<RANGE>` / `SVFROMDATE`+`SVTODATE` without `Formulae`**, or `<COLLECTION NAME="Vouchers of Company">`, or `<NATIVEMETHOD>` / TDL `ChildOf` / index-by-date, or export 1 chunk of `<TYPE>Collection</TYPE>` sorted/sliced without 12× repeated full scans)?
2. Why did **Apr, Jun, Aug, Sep, Nov, Feb** specifically return `0` in one run while **May, Jul, Oct, Dec, Jan, Mar** returned 207–285 vouchers each? Does TallyPrime return a `TIME_OUT` or mis-filtered date / response encoding quirk on certain months or empty/specific voucher types?
3. Look at the latest screenshot (`Batch Size: Weekly`, empty Company/Dates -> `"The accounting software on port 9000 took too long to reply for a full period"`): why did **empty `From Date` / `To Date` + `Weekly`** immediately fail? (Hint: if `Company Name` is left blank and `List of Companies` returned multiple companies or didn't populate dates, OR `LekhaVoucherCol` timed out in the first step!)

---

## 4. Complete Source Code (Verbatims From Current Workspace)

### File 1: `electron/engine/liveTallyQueries.ts`

```ts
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
  const fetchFields = [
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
  return `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>LekhaVoucherCol</ID></HEADER><BODY><DESC><STATICVARIABLES>${companyTag}${rangeTags}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="LekhaVoucherCol" ISMODIFY="No"><TYPE>Voucher</TYPE><FETCH>${fetchFields}</FETCH>${filterTag}</COLLECTION>${formulaTag}</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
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
```

---

### File 2: `electron/engine/liveTallyTransport.ts`

```ts
import * as http from 'http';
import {
  buildDayBookXml,
  buildVoucherCollectionXml,
  splitChunkInHalf,
  type DateChunk
} from './liveTallyQueries';
import { inspectVoucherDatesInRange } from './liveTallyDateHelpers';

export { inspectVoucherDatesInRange };

export interface LiveXmlDocument {
  label: string;
  xml: string;
}

export interface CollectionFetchOutcome {
  xml: string;
  warning?: string;
}

const DEFAULT_MAX_RESPONSE_BYTES = 96 * 1024 * 1024;

export function isSplitEligibleError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '');
  return /timed out|ETIMEDOUT|CHUNK_TOO_LARGE|Invalid string length|string longer than|ERR_STRING_TOO_LONG/i.test(
    msg
  );
}

/** Strips illegal XML 1.0 control characters and Tally &#4; markers before parsing. */
export function sanitizeTallyRawXml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&#0*4;/gi, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

/** Extracts Tally <LINEERROR> diagnostics (e.g. Company Name mismatch) if present. */
export function extractTallyLineError(xml: string): string | null {
  if (!xml) return null;
  const m = xml.match(/<LINEERROR\b[^>]*>([\s\S]*?)<\/LINEERROR>/i);
  const msg = m?.[1]?.replace(/<[^>]*>/g, '').trim();
  return msg || null;
}

/** Converts low-level Node/HTTP/V8/SQLite errors into plain English for accountants. */
export function formatLiveSyncError(err: unknown, port = 9000): string {
  const raw = String((err as any)?.message || err || '').trim();
  if (/Invalid string length|string longer than|ERR_STRING_TOO_LONG|CHUNK_TOO_LARGE/i.test(raw)) {
    return 'This company batch returned too much XML at once. Click "Retry in Smaller Batches" to pull accounts and vouchers in smaller weekly parts.';
  }
  if (/ETIMEDOUT|timed out/i.test(raw)) {
    return `The accounting software on port ${port} took too long to reply for a full period. Click "Retry in Smaller Batches" to pull shorter date ranges.`;
  }
  if (/ECONNREFUSED|ECONNRESET|socket hang up/i.test(raw)) {
    return `Could not reach the accounting app on port ${port}. Open TallyPrime -> press F1 (Help) -> Settings -> Connectivity -> Client/Server Configuration -> enable Port ${port}.`;
  }
  if (/Could not find|not found|company.*not.*open|LINEERROR/i.test(raw)) {
    return `Company Name mismatch on port ${port}: ${raw.replace(/^LINEERROR:\s*/i, '')}. Check that the exact company is open in the other software.`;
  }
  if (/SQLITE_/i.test(raw)) {
    return 'Could not save this imported batch to your company database. Check free disk space or close other windows holding the file and try again.';
  }
  return raw || `Failed to pull data from localhost:${port}.`;
}

/**
 * Posts an XML envelope strictly to the local loopback gateway on this PC
 * (`127.0.0.1`). No external network hosts are ever contacted.
 */
export function postLoopbackXml(
  port: number,
  xmlEnvelope: string,
  timeoutMs = 15000,
  transport: typeof http.request = http.request,
  maxBytes = DEFAULT_MAX_RESPONSE_BYTES
): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let hardTimer: ReturnType<typeof setTimeout> | null = null;
    const clearHardTimer = () => {
      if (hardTimer !== null) {
        clearTimeout(hardTimer);
        hardTimer = null;
      }
    };
    const finishResolve = (val: string) => {
      if (settled) return;
      settled = true;
      clearHardTimer();
      resolve(val);
    };
    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearHardTimer();
      reject(err);
    };

    const req = transport(
      {
        hostname: '127.0.0.1',
        port,
        path: '/',
        method: 'POST',
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Content-Length': Buffer.byteLength(xmlEnvelope, 'utf8')
        },
        timeout: timeoutMs
      },
      (res) => {
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        res.on('data', (c) => {
          const piece = Buffer.isBuffer(c) ? c : Buffer.from(c);
          totalBytes += piece.length;
          if (totalBytes > maxBytes) {
            const err = new Error(
              `CHUNK_TOO_LARGE: Response exceeded ${Math.round(maxBytes / (1024 * 1024))} MB limit.`
            );
            finishReject(err);
            try {
              req.destroy(err);
            } catch {
              // Ignore stream cleanup errors
            }
            return;
          }
          chunks.push(piece);
        });
        res.on('end', () => {
          if (settled) return;
          try {
            const buf = Buffer.concat(chunks);
            if (buf.length > maxBytes) {
              finishReject(new Error(`CHUNK_TOO_LARGE: Response exceeded ${Math.round(maxBytes / (1024 * 1024))} MB limit.`));
              return;
            }
            const rawText =
              buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe
                ? buf.slice(2).toString('utf16le')
                : buf.toString('utf8');
            const text = sanitizeTallyRawXml(rawText);
            const lineErr = extractTallyLineError(text);
            if (lineErr && !/<(VOUCHER|LEDGER|GROUP|STOCKITEM|COMPANY)\b/i.test(text)) {
              finishReject(new Error(`LINEERROR: ${lineErr}`));
              return;
            }
            finishResolve(text);
          } catch (err: any) {
            const msg = String(err?.message || err || '');
            if (/Invalid string length|string longer than|ERR_STRING_TOO_LONG/i.test(msg)) {
              finishReject(new Error(`CHUNK_TOO_LARGE: ${msg}`));
            } else {
              finishReject(err);
            }
          }
        });
        res.on('error', finishReject);
      }
    );

    req.on('timeout', () => {
      const err = new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for port ${port}.`);
      finishReject(err);
      try {
        req.destroy(err);
      } catch {
        // Ignore cleanup errors on already rejected socket
      }
    });
    req.on('error', finishReject);
    hardTimer = setTimeout(() => {
      const err = new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for port ${port}.`);
      finishReject(err);
      try {
        req.destroy(err);
      } catch {
        // Ignore cleanup errors on already rejected socket
      }
    }, timeoutMs);
    req.write(xmlEnvelope);
    req.end();
  });
}

export async function tryOptionalXml(
  port: number,
  xmlReq: string,
  timeoutMs: number,
  transport: typeof http.request
): Promise<string> {
  try {
    const res = await postLoopbackXml(port, xmlReq, timeoutMs, transport);
    return res && res.includes('<') ? res : '';
  } catch {
    return '';
  }
}

export async function fetchCollectionSafely(
  port: number,
  label: string,
  xmlReq: string,
  timeoutMs: number,
  transport: typeof http.request
): Promise<CollectionFetchOutcome> {
  try {
    const res = await postLoopbackXml(port, xmlReq, timeoutMs, transport);
    return { xml: res && res.includes('<') ? res : '' };
  } catch (err: any) {
    return {
      xml: '',
      warning: `Skipped ${label}: ${formatLiveSyncError(err, port)}`
    };
  }
}

export function countVouchersInXml(xml: string): number {
  const matches = xml.match(/<VOUCHER\b/gi);
  return matches ? matches.length : 0;
}

export async function fetchVoucherChunkRecursive(
  port: number,
  companyName: string | undefined,
  chunk: DateChunk,
  timeoutMs: number,
  transport: typeof http.request,
  depth = 0,
  onStatus?: (subDetail: string) => void,
  isAborted?: () => boolean
): Promise<LiveXmlDocument[]> {
  if (isAborted?.()) {
    throw new Error('LIVE_SYNC_CANCELLED');
  }
  const stepTimeout = timeoutMs < 5000 ? timeoutMs : Math.max(timeoutMs, 120000);
  try {
    onStatus?.(`Fetching slim vouchers (${chunk.label})...`);
    const colXml = await postLoopbackXml(
      port,
      buildVoucherCollectionXml(companyName, chunk.fromIso, chunk.toIso),
      stepTimeout,
      transport
    );
    const colInspect = inspectVoucherDatesInRange(colXml, chunk.fromIso, chunk.toIso);
    if (colInspect.inRange > 0) {
      return [{ label: `Vouchers (${chunk.label})`, xml: colXml }];
    }

    if (!/<COLLECTION\b/i.test(colXml)) {
      if (isAborted?.()) throw new Error('LIVE_SYNC_CANCELLED');
      onStatus?.(`Checking Day Book (${chunk.label})...`);
      const dbXml = await postLoopbackXml(
        port,
        buildDayBookXml(companyName, chunk.fromIso, chunk.toIso),
        stepTimeout,
        transport
      );
      if (inspectVoucherDatesInRange(dbXml, chunk.fromIso, chunk.toIso).inRange > 0) {
        return [{ label: `Vouchers (${chunk.label})`, xml: dbXml }];
      }
    }

    return [];
  } catch (err: any) {
    if (String(err?.message || '').includes('LIVE_SYNC_CANCELLED')) throw err;
    if (isSplitEligibleError(err) && depth < 3) {
      const halves = splitChunkInHalf(chunk);
      if (halves) {
        onStatus?.(`Splitting ${chunk.label} into ${halves[0].label} & ${halves[1].label}...`);
        await new Promise((r) => setTimeout(r, 600));
        const left = await fetchVoucherChunkRecursive(port, companyName, halves[0], timeoutMs, transport, depth + 1, onStatus, isAborted);
        await new Promise((r) => setTimeout(r, 400));
        const right = await fetchVoucherChunkRecursive(port, companyName, halves[1], timeoutMs, transport, depth + 1, onStatus, isAborted);
        return [...left, ...right];
      }
    }
    throw err;
  }
}
```

---

### File 3: `electron/engine/liveTallyConnector.ts`

```ts
import * as http from 'http';
import {
  buildCompanyListXml,
  buildCompanyProfileXml,
  extractCompanyInfos,
  validatePort,
  type LiveCompanyInfo
} from './liveTallyQueries';
import {
  formatLiveSyncError,
  isSplitEligibleError,
  postLoopbackXml,
  tryOptionalXml,
  type LiveXmlDocument
} from './liveTallyTransport';
import { pullMastersInChunks } from './liveTallyMastersSync';
import { prepareVoucherChunks, pullVouchersInBatches } from './liveTallyVouchersSync';
import { mergeParsedBundlesInNode, parseTallyXmlInNode } from './tallyNodeXmlParser';
import type { TallyParsedBundle } from '../../src/shared/tallyImportTypes';

export type { LiveCompanyInfo, LiveXmlDocument };
export { postLoopbackXml };

export interface LivePingResult {
  connected: boolean;
  port: number;
  companies: string[];
  companyDetails?: LiveCompanyInfo[];
  message: string;
}

export interface LiveProgressUpdate {
  step: number;
  totalSteps: number;
  stage: string;
  detail: string;
  vouchersPulled?: number;
}

export interface LiveFetchOptions {
  port?: number;
  companyName?: string;
  fromDate?: string;
  toDate?: string;
  chunkDays?: number;
  timeoutMs?: number;
  parseInMain?: boolean;
  onProgress?: (progress: LiveProgressUpdate) => void;
  isAborted?: () => boolean;
}

export interface LiveFetchResult {
  success: boolean;
  port: number;
  companyName?: string;
  detectedFromDate?: string;
  detectedToDate?: string;
  mastersXml?: string;
  vouchersXml?: string;
  xmlDocuments?: LiveXmlDocument[];
  parsedBundle?: TallyParsedBundle;
  vouchersCount?: number;
  warnings?: string[];
  canRetrySmallerBatches?: boolean;
  error?: string;
}

export function extractCompanyNamesFromResponse(xml: string): string[] {
  return extractCompanyInfos(xml).map((c) => c.name);
}

export async function checkLiveDesktopConnection(
  portInput?: number,
  transport: typeof http.request = http.request
): Promise<LivePingResult> {
  const port = validatePort(portInput);
  try {
    const raw = await postLoopbackXml(port, buildCompanyListXml(), 6000, transport);
    const companyDetails = extractCompanyInfos(raw);
    const companies = companyDetails.map((c) => c.name);
    return {
      connected: true,
      port,
      companies,
      companyDetails,
      message:
        companies.length > 0
          ? `Connected on port ${port}. Found ${companies.length} open company(s).`
          : `Port ${port} responded, but no company is open right now.`
    };
  } catch (err: any) {
    return {
      connected: false,
      port,
      companies: [],
      companyDetails: [],
      message: formatLiveSyncError(err, port)
    };
  }
}

export async function fetchLiveDesktopData(
  options: LiveFetchOptions = {},
  transport: typeof http.request = http.request
): Promise<LiveFetchResult> {
  const port = validatePort(options.port);
  const requestTimeout = options.timeoutMs ?? 90000;
  const masterTimeout = Math.min(requestTimeout, 60000);
  const warnings: string[] = [];
  const masterDocs: LiveXmlDocument[] = [];
  const voucherDocs: LiveXmlDocument[] = [];

  try {
    if (options.isAborted?.()) throw new Error('Live sync was cancelled by user.');
    options.onProgress?.({
      step: 1,
      totalSteps: 7,
      stage: 'company',
      detail: 'Reading open company details & period...'
    });

    let effectiveCompany = options.companyName?.trim() || undefined;
    let effectiveFrom = options.fromDate?.trim() || undefined;
    let effectiveTo = options.toDate?.trim() || undefined;

    const listRaw = await tryOptionalXml(port, buildCompanyListXml(), 8000, transport);
    const infos = listRaw ? extractCompanyInfos(listRaw) : [];
    const matchedInfo =
      (effectiveCompany && infos.find((c) => c.name.toLowerCase() === effectiveCompany!.toLowerCase())) ||
      infos[0];

    if (matchedInfo) {
      if (!effectiveCompany) effectiveCompany = matchedInfo.name;
      if (!effectiveFrom && matchedInfo.fromDate) effectiveFrom = matchedInfo.fromDate;
      if (!effectiveTo && matchedInfo.toDate) effectiveTo = matchedInfo.toDate;
    }

    const parseInMain = Boolean(options.parseInMain);
    const parsedChunks: TallyParsedBundle[] = [];
    const pushDoc = (label: string, xml: string, target: LiveXmlDocument[]) => {
      if (!xml || !xml.trim().includes('<')) return;
      if (parseInMain) {
        try {
          parsedChunks.push(parseTallyXmlInNode(xml, label));
        } catch (err: any) {
          warnings.push(`${label}: ${formatLiveSyncError(err, port)}`);
        }
      } else {
        target.push({ label, xml });
      }
    };

    const companyProfileXml = await tryOptionalXml(port, buildCompanyProfileXml(effectiveCompany), 15000, transport);
    if (companyProfileXml) {
      pushDoc('Company Profile', companyProfileXml, masterDocs);
      const pInfo = extractCompanyInfos(companyProfileXml)[0];
      if (pInfo) {
        if (!effectiveFrom && pInfo.fromDate) effectiveFrom = pInfo.fromDate;
        if (!effectiveTo && pInfo.toDate) effectiveTo = pInfo.toDate;
      }
    }

    const chunks = await prepareVoucherChunks({
      port,
      companyName: effectiveCompany,
      fromIso: effectiveFrom,
      toIso: effectiveTo,
      chunkDays: options.chunkDays,
      transport,
      onProgress: options.onProgress,
      isAborted: options.isAborted
    });
    const totalSteps = 6 + Math.max(1, chunks.length);

    if (options.isAborted?.()) throw new Error('Live sync was cancelled by user.');
    await pullMastersInChunks({
      port, companyName: effectiveCompany, masterTimeout, totalSteps,
      transport, onProgress: options.onProgress, pushDoc, masterDocs, warnings
    });

    const vouchersCount = await pullVouchersInBatches(
      {
        port,
        companyName: effectiveCompany,
        fromIso: effectiveFrom,
        toIso: effectiveTo,
        chunkDays: options.chunkDays,
        requestTimeout,
        transport,
        onProgress: options.onProgress,
        isAborted: options.isAborted,
        pushDoc,
        voucherDocs,
        warnings
      },
      chunks,
      totalSteps
    );

    if (parseInMain) {
      if (parsedChunks.length === 0) {
        return {
          success: false,
          port,
          error: 'Local desktop server responded, but no masters or voucher records were returned.'
        };
      }
      const parsedBundle = mergeParsedBundlesInNode(parsedChunks);
      if (warnings.length > 0) {
        parsedBundle.logs = [...parsedBundle.logs, ...warnings];
      }
      return {
        success: true,
        port,
        companyName: effectiveCompany,
        detectedFromDate: effectiveFrom,
        detectedToDate: effectiveTo,
        parsedBundle,
        vouchersCount,
        warnings: warnings.length > 0 ? warnings : undefined
      };
    }

    const SAFE_JOIN_CHARS = 8_000_000;
    const joinIfSmall = (docs: LiveXmlDocument[]): string | undefined => {
      const total = docs.reduce((s, d) => s + d.xml.length, 0);
      return total < SAFE_JOIN_CHARS ? docs.map((d) => d.xml).join('\n') : undefined;
    };

    const xmlDocuments = [...masterDocs, ...voucherDocs];
    return {
      success: true,
      port,
      companyName: effectiveCompany,
      detectedFromDate: effectiveFrom,
      detectedToDate: effectiveTo,
      mastersXml: joinIfSmall(masterDocs),
      vouchersXml: joinIfSmall(voucherDocs),
      xmlDocuments,
      vouchersCount,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  } catch (err: any) {
    return {
      success: false,
      port,
      canRetrySmallerBatches: isSplitEligibleError(err),
      error: formatLiveSyncError(err, port)
    };
  }
}
```

---

### File 4: `electron/engine/liveTallyVouchersSync.ts`

```ts
import type * as http from 'http';
import {
  buildDateChunks,
  buildDayBookXml,
  computeFyEndFromStart,
  type DateChunk
} from './liveTallyQueries';
import {
  countVouchersInXml,
  fetchVoucherChunkRecursive,
  formatLiveSyncError,
  isSplitEligibleError,
  postLoopbackXml,
  type LiveXmlDocument
} from './liveTallyTransport';
import type { LiveProgressUpdate } from './liveTallyConnector';

export interface PullVouchersArgs {
  port: number;
  companyName?: string;
  fromIso?: string;
  toIso?: string;
  chunkDays?: number;
  requestTimeout: number;
  transport: typeof http.request;
  onProgress?: (progress: LiveProgressUpdate) => void;
  isAborted?: () => boolean;
  pushDoc: (label: string, xml: string, target: LiveXmlDocument[]) => void;
  voucherDocs: LiveXmlDocument[];
  warnings: string[];
}

export async function prepareVoucherChunks(args: {
  port: number;
  companyName?: string;
  fromIso?: string;
  toIso?: string;
  chunkDays?: number;
  transport: typeof http.request;
  onProgress?: (progress: LiveProgressUpdate) => void;
  isAborted?: () => boolean;
}): Promise<DateChunk[]> {
  return buildDateChunks(args.fromIso, args.toIso, args.chunkDays);
}

export async function pullVouchersInBatches(
  args: PullVouchersArgs,
  chunks: DateChunk[],
  totalSteps: number
): Promise<number> {
  const { port, companyName, fromIso, toIso, requestTimeout, transport, onProgress, isAborted, pushDoc, voucherDocs, warnings } = args;
  let vouchersCount = 0;

  if (chunks.length > 0) {
    const chunkTimeout = Math.max(requestTimeout, 120000);
    for (let i = 0; i < chunks.length; i++) {
      if (isAborted?.()) throw new Error('Live sync was cancelled by user.');
      const chunk = chunks[i];
      const emitChunkProgress = (sub?: string) =>
        onProgress?.({
          step: 7 + i,
          totalSteps,
          stage: 'vouchers',
          detail: sub
            ? `Pulling vouchers: ${chunk.label} (${i + 1}/${chunks.length}) — ${sub}`
            : `Pulling vouchers: ${chunk.label} (${i + 1}/${chunks.length})...`,
          vouchersPulled: vouchersCount
        });
      emitChunkProgress();
      try {
        const docs = await fetchVoucherChunkRecursive(
          port, companyName, chunk, chunkTimeout, transport, 0,
          (sub) => emitChunkProgress(sub), isAborted
        );
        let monthPulled = 0;
        for (const d of docs) {
          const c = countVouchersInXml(d.xml);
          monthPulled += c;
          vouchersCount += c;
          pushDoc(d.label, d.xml, voucherDocs);
        }
        warnings.push(`${chunk.label}: ${monthPulled} voucher(s) pulled`);
        emitChunkProgress(`${monthPulled} vouchers`);
      } catch (chunkErr: any) {
        const msg = String(chunkErr?.message || chunkErr || '');
        if (/LIVE_SYNC_CANCELLED|cancelled|ECONNREFUSED|ECONNRESET/i.test(msg)) {
          throw chunkErr;
        }
        warnings.push(`Skipped ${chunk.label}: ${formatLiveSyncError(chunkErr, port)}`);
        emitChunkProgress('skipped (timed out)');
      }
      if (i + 1 < chunks.length) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
    return vouchersCount;
  }

  onProgress?.({ step: 7, totalSteps, stage: 'vouchers', detail: 'Pulling Day Book vouchers...', vouchersPulled: 0 });
  try {
    const rawVouchers = await postLoopbackXml(port, buildDayBookXml(companyName, fromIso, toIso), requestTimeout, transport);
    if (rawVouchers && rawVouchers.trim().includes('<')) {
      vouchersCount += countVouchersInXml(rawVouchers);
      pushDoc('Live Daybook', rawVouchers, voucherDocs);
    }
  } catch (dbErr: any) {
    if (!isSplitEligibleError(dbErr)) throw dbErr;
    const yr = new Date().getUTCFullYear();
    const defaultStart = fromIso || `${yr}-04-01`;
    const defaultEnd = toIso || computeFyEndFromStart(defaultStart) || `${yr + 1}-03-31`;
    const fallbackChunks = buildDateChunks(defaultStart, defaultEnd, args.chunkDays ?? 7);
    warnings.push('Full Day Book response was too large; automatically switched to progressive date batches.');
    for (const fc of fallbackChunks) {
      const docs = await fetchVoucherChunkRecursive(port, companyName, fc, requestTimeout, transport);
      for (const d of docs) {
        vouchersCount += countVouchersInXml(d.xml);
        pushDoc(d.label, d.xml, voucherDocs);
      }
    }
  }
  return vouchersCount;
}
```

---

### File 5: `electron/engine/liveTallyMastersSync.ts`

```ts
import type * as http from 'http';
import {
  buildAllAccountsXml,
  buildInventoryCollectionXml,
  buildLedgerPrefixCollectionXml
} from './liveTallyQueries';
import {
  fetchCollectionSafely,
  formatLiveSyncError,
  isSplitEligibleError,
  postLoopbackXml,
  type LiveXmlDocument
} from './liveTallyTransport';
import type { LiveProgressUpdate } from './liveTallyConnector';

const LEDGER_PREFIX_BATCHES: Array<{ id: string; label: string; formula: string }> = [
  { id: 'AE', label: 'Ledgers (A–E)', formula: '$$Upper:($$StringPart:$Name:0:1) < "F"' },
  { id: 'FL', label: 'Ledgers (F–L)', formula: '$$Upper:($$StringPart:$Name:0:1) >= "F" AND $$Upper:($$StringPart:$Name:0:1) <= "L"' },
  { id: 'MR', label: 'Ledgers (M–R)', formula: '$$Upper:($$StringPart:$Name:0:1) >= "M" AND $$Upper:($$StringPart:$Name:0:1) <= "R"' },
  { id: 'SZ', label: 'Ledgers (S–Z & Other)', formula: '$$Upper:($$StringPart:$Name:0:1) >= "S"' }
];

export async function pullMastersInChunks(opts: {
  port: number;
  companyName?: string;
  masterTimeout: number;
  totalSteps: number;
  transport: typeof http.request;
  onProgress?: (progress: LiveProgressUpdate) => void;
  pushDoc: (label: string, xml: string, target: LiveXmlDocument[]) => void;
  masterDocs: LiveXmlDocument[];
  warnings: string[];
}): Promise<void> {
  const { port, companyName, masterTimeout, totalSteps, transport, onProgress, pushDoc, masterDocs, warnings } = opts;

  onProgress?.({
    step: 2,
    totalSteps,
    stage: 'accounts',
    detail: 'Pulling Groups & Ledgers (List of Accounts)...'
  });

  try {
    const accountsXml = await postLoopbackXml(port, buildAllAccountsXml(companyName), masterTimeout, transport);
    pushDoc('Accounting Masters', accountsXml, masterDocs);
  } catch (accErr: any) {
    if (!isSplitEligibleError(accErr)) throw accErr;
    warnings.push('List of Accounts was large; switched automatically to split Group & Ledger collections.');

    const grpOutcome = await fetchCollectionSafely(
      port,
      'Account Groups',
      buildInventoryCollectionXml(companyName, 'Group'),
      masterTimeout,
      transport
    );
    if (grpOutcome.warning) warnings.push(grpOutcome.warning);
    if (grpOutcome.xml) pushDoc('Account Groups', grpOutcome.xml, masterDocs);

    try {
      const ledXml = await postLoopbackXml(
        port,
        buildInventoryCollectionXml(companyName, 'Ledger'),
        masterTimeout,
        transport
      );
      pushDoc('Ledgers', ledXml, masterDocs);
    } catch (ledErr: any) {
      if (!isSplitEligibleError(ledErr)) {
        warnings.push(`Skipped Ledgers: ${formatLiveSyncError(ledErr, port)}`);
      } else {
        warnings.push('Ledger list exceeded single chunk size; pulling ledgers alphabetically in batches.');
        for (const batch of LEDGER_PREFIX_BATCHES) {
          const res = await fetchCollectionSafely(
            port,
            batch.label,
            buildLedgerPrefixCollectionXml(companyName, batch.id, batch.formula),
            masterTimeout,
            transport
          );
          if (res.warning) warnings.push(res.warning);
          if (res.xml) pushDoc(batch.label, res.xml, masterDocs);
        }
      }
    }
  }

  const invTargets: Array<{ key: 'Unit' | 'StockGroup' | 'Godown' | 'StockItem'; label: string; step: number }> = [
    { key: 'Unit', label: 'Units of Measure', step: 3 },
    { key: 'StockGroup', label: 'Stock Groups', step: 4 },
    { key: 'Godown', label: 'Godowns / Locations', step: 5 },
    { key: 'StockItem', label: 'Stock Items & GST/HSN', step: 6 }
  ];

  for (const inv of invTargets) {
    onProgress?.({
      step: inv.step,
      totalSteps,
      stage: inv.key.toLowerCase(),
      detail: `Pulling ${inv.label}...`
    });
    const outcome = await fetchCollectionSafely(
      port,
      inv.label,
      buildInventoryCollectionXml(companyName, inv.key),
      45000,
      transport
    );
    if (outcome.warning) warnings.push(outcome.warning);
    if (outcome.xml) pushDoc(inv.label, outcome.xml, masterDocs);
    await new Promise((r) => setTimeout(r, 350));
  }
}
```

---

### File 6: `electron/engine/liveTallyDateHelpers.ts`

```ts
export interface DateChunk {
  fromIso: string;
  toIso: string;
  label: string;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toCompactDate(isoDate?: string): string {
  if (!isoDate) return '';
  return isoDate.replace(/[^0-9]/g, '').slice(0, 8);
}

export function compactToIsoDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length !== 8) return undefined;
  const y = Number(digits.slice(0, 4));
  const m = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

/** Converts ISO `2025-04-01` to Tally TDL date literal `1-Apr-2025`. */
export function toTallyDateLiteral(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const y = isoDate.slice(0, 4);
  const mIdx = parseInt(isoDate.slice(5, 7), 10) - 1;
  const d = parseInt(isoDate.slice(8, 10), 10);
  const mon = MONTH_NAMES[mIdx];
  if (!mon || !d) return '';
  return `${d}-${mon}-${y}`;
}

function toFourDigitYear(yStr: string): string {
  if (yStr.length === 4) return yStr;
  const n = Number(yStr);
  return String(n >= 70 ? 1900 + n : 2000 + n);
}

export function computeFyEndFromStart(startIso: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return undefined;
  const y = Number(startIso.slice(0, 4));
  const m = Number(startIso.slice(5, 7));
  const endYear = m >= 4 ? y + 1 : y;
  return `${endYear}-03-31`;
}

export function inferDatesFromCompanyName(name: string): { fromDate?: string; toDate?: string } {
  const rangeRe = /(\d{2})[./-](\d{2})[./-](\d{2,4})\s*(?:to|-|–)\s*(\d{2})[./-](\d{2})[./-](\d{2,4})/i;
  const match = rangeRe.exec(name);
  if (match) {
    const [, d1, m1, y1, d2, m2, y2] = match;
    const fyStart = `${toFourDigitYear(y1)}-${m1}-${d1}`;
    const fyEnd = `${toFourDigitYear(y2)}-${m2}-${d2}`;
    return { fromDate: fyStart, toDate: fyEnd };
  }
  const fromMonthRe = /\bfrom\s+(\d{1,2})[-./\s]([a-z]{3,9})[-./\s](\d{2,4})\b/i;
  const fromMatch = fromMonthRe.exec(name);
  if (fromMatch) {
    const day = String(parseInt(fromMatch[1], 10) || 1).padStart(2, '0');
    const mIdx = MONTH_NAMES.findIndex((m) => fromMatch[2].toLowerCase().startsWith(m.toLowerCase()));
    if (mIdx >= 0) {
      const fromDate = `${toFourDigitYear(fromMatch[3])}-${String(mIdx + 1).padStart(2, '0')}-${day}`;
      return { fromDate, toDate: computeFyEndFromStart(fromDate) };
    }
  }
  const fyYearRe = /\b(20\d{2})\s*[-/]\s*(\d{2}|20\d{2})\b/;
  const fyMatch = fyYearRe.exec(name);
  if (fyMatch) {
    const startYear = fyMatch[1];
    const endYear = toFourDigitYear(fyMatch[2]);
    return { fromDate: `${startYear}-04-01`, toDate: `${endYear}-03-31` };
  }
  return {};
}

function formatIsoUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildMonthlyDateChunks(fromIso?: string, toIso?: string): DateChunk[] {
  if (!fromIso || !toIso || !/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return [];
  }
  const start = new Date(`${fromIso}T00:00:00Z`);
  const end = new Date(`${toIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }

  const chunks: DateChunk[] = [];
  let cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 120) {
    guard += 1;
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const monthEnd = new Date(Date.UTC(year, month + 1, 0));
    const chunkEnd = monthEnd < end ? monthEnd : end;
    chunks.push({
      fromIso: formatIsoUtc(cursor),
      toIso: formatIsoUtc(chunkEnd),
      label: `${MONTH_NAMES[month]} ${year}`
    });
    cursor = new Date(Date.UTC(chunkEnd.getUTCFullYear(), chunkEnd.getUTCMonth(), chunkEnd.getUTCDate() + 1));
  }
  return chunks;
}

export function buildDateChunks(fromIso?: string, toIso?: string, chunkDays?: number): DateChunk[] {
  if (!chunkDays || chunkDays >= 28) {
    return buildMonthlyDateChunks(fromIso, toIso);
  }
  if (!fromIso || !toIso || !/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return [];
  }
  const start = new Date(`${fromIso}T00:00:00Z`);
  const end = new Date(`${toIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }
  const step = Math.max(1, Math.min(28, Math.floor(chunkDays)));
  const chunks: DateChunk[] = [];
  let cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 1500) {
    guard += 1;
    const rawEnd = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + step - 1));
    const chunkEnd = rawEnd < end ? rawEnd : end;
    const fIso = formatIsoUtc(cursor);
    const tIso = formatIsoUtc(chunkEnd);
    chunks.push({ fromIso: fIso, toIso: tIso, label: `${fIso} → ${tIso}` });
    cursor = new Date(Date.UTC(chunkEnd.getUTCFullYear(), chunkEnd.getUTCMonth(), chunkEnd.getUTCDate() + 1));
  }
  return chunks;
}

export function splitChunkInHalf(chunk: DateChunk): [DateChunk, DateChunk] | null {
  const start = new Date(`${chunk.fromIso}T00:00:00Z`);
  const end = new Date(`${chunk.toIso}T00:00:00Z`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (diffDays < 1) return null;
  const mid = new Date(start.getTime() + Math.floor(diffDays / 2) * 86400000);
  const next = new Date(mid.getTime() + 86400000);
  const midIso = formatIsoUtc(mid);
  const nextIso = formatIsoUtc(next);
  return [
    { fromIso: chunk.fromIso, toIso: midIso, label: `${chunk.label} (Part 1)` },
    { fromIso: nextIso, toIso: chunk.toIso, label: `${chunk.label} (Part 2)` }
  ];
}

const SHORT_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function normalizeVoucherDateToCompact(raw: string): string {
  const cleaned = raw.replace(/&#\d+;/g, '').trim();
  if (!cleaned) return '';
  if (/^\d{8}$/.test(cleaned)) return cleaned;
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(cleaned);
  if (isoMatch) return `${isoMatch[1]}${isoMatch[2].padStart(2, '0')}${isoMatch[3].padStart(2, '0')}`;
  const dmyTextMatch = /^(\d{1,2})[-/\s]([a-z]{3,9})[-/\s](\d{2,4})$/i.exec(cleaned);
  if (dmyTextMatch) {
    const mIdx = SHORT_MONTHS.findIndex((m) => dmyTextMatch[2].toLowerCase().startsWith(m));
    if (mIdx >= 0) {
      const yNum = Number(dmyTextMatch[3]);
      const fullYear = dmyTextMatch[3].length === 2 ? String(yNum >= 70 ? 1900 + yNum : 2000 + yNum) : dmyTextMatch[3];
      return `${fullYear}${String(mIdx + 1).padStart(2, '0')}${dmyTextMatch[1].padStart(2, '0')}`;
    }
  }
  return '';
}

export function inspectVoucherDatesInRange(
  xml: string,
  fromIso: string,
  toIso: string
): { total: number; inRange: number; outOfRange: number } {
  if (!xml) return { total: 0, inRange: 0, outOfRange: 0 };
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const voucherRe = /<VOUCHER\b[^>]*>([\s\S]*?)<\/VOUCHER>/gi;
  let total = 0;
  let inRange = 0;
  let outOfRange = 0;
  let m: RegExpExecArray | null;
  while ((m = voucherRe.exec(xml)) !== null) {
    total += 1;
    const body = m[1] || '';
    const dateRaw =
      /<DATE[^>]*>([^<]*)<\/DATE>/i.exec(body)?.[1] ||
      /<EFFECTIVEDATE[^>]*>([^<]*)<\/EFFECTIVEDATE>/i.exec(body)?.[1] ||
      '';
    const compact = normalizeVoucherDateToCompact(dateRaw);
    if (!compact || !fromCompact || !toCompact) {
      if (compact) inRange += 1;
      continue;
    }
    if (compact >= fromCompact && compact <= toCompact) inRange += 1;
    else outOfRange += 1;
  }
  return { total, inRange, outOfRange };
}
```

---

### File 7: `electron/db/tallyImportHandlers.ts` (Live Sync IPC section)

```ts
  let liveSyncAborted = false;

  ipcMain.handle('tally:liveCancel', () => {
    liveSyncAborted = true;
    return { success: true };
  });

  ipcMain.handle('tally:liveFetch', async (event, payload?: LiveFetchOptions) => {
    liveSyncAborted = false;
    try {
      return await fetchLiveDesktopData({
        ...(payload || {}),
        parseInMain: true,
        isAborted: () => liveSyncAborted,
        onProgress: (progress) => {
          try {
            if (!event.sender.isDestroyed()) {
              event.sender.send('tally:liveProgress', progress);
            }
          } catch {
            // Non-fatal progress delivery
          }
        }
      });
    } catch (err: any) {
      const port = Number(payload?.port ?? 9000);
      return {
        success: false,
        port,
        canRetrySmallerBatches: isSplitEligibleError(err),
        error: formatLiveSyncError(err, port)
      };
    }
  });
```

---

### File 8: `src/components/utilities/LiveConnectorPanel.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { Wifi, RefreshCw, Download, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { getDbBridge } from '../../services/dbBridge';
import { mergeTallyXmlDocuments } from '../../services/tallyXmlParser';
import { formatHumanSyncError } from '../../utils/liveSyncErrorHelper';
import type { TallyParsedBundle } from '../../shared/tallyImportTypes';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

interface LiveCompanyDetail { name: string; fromDate?: string; toDate?: string }
interface LiveProgressState { step: number; totalSteps: number; stage: string; detail: string; vouchersPulled?: number }

interface LiveConnectorPanelProps {
  defaultFromDate?: string;
  defaultToDate?: string;
  onBundleReady: (bundle: TallyParsedBundle, sourceLabel: string) => void;
  onError: (msg: string) => void;
}

export const LiveConnectorPanel: React.FC<LiveConnectorPanelProps> = ({
  defaultFromDate: _defaultFromDate = '',
  defaultToDate: _defaultToDate = '',
  onBundleReady,
  onError
}) => {
  const { tr } = useTranslation();
  const [port, setPort] = useState(9000);
  const [companyName, setCompanyName] = useState('');
  const [companies, setCompanies] = useState<string[]>([]);
  const [companyDetails, setCompanyDetails] = useState<LiveCompanyDetail[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [chunkDays, setChunkDays] = useState<number>(0);
  const [status, setStatus] = useState<{ connected?: boolean; message: string; canRetrySmaller?: boolean } | null>(null);
  const [progress, setProgress] = useState<LiveProgressState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => setProgress(null), []);

  const applyCompanyDates = (name: string, details: LiveCompanyDetail[]) => {
    const match = details.find((d) => d.name.toLowerCase() === name.toLowerCase());
    if (match?.fromDate) setFromDate(match.fromDate);
    if (match?.toDate) setToDate(match.toDate);
  };

  const handleTestConnection = async () => {
    const bridge = getDbBridge();
    if (!bridge?.pingLiveImport) {
      setStatus({ connected: false, message: 'Live desktop connection requires running the Windows desktop app (Electron).' });
      return;
    }
    setBusy(true);
    try {
      const res = await bridge.pingLiveImport(port);
      const list = Array.isArray(res?.companies) ? res.companies : [];
      const details: LiveCompanyDetail[] = Array.isArray(res?.companyDetails) ? res.companyDetails : [];
      setCompanies(list);
      setCompanyDetails(details);

      const selected = companyName && list.includes(companyName) ? companyName : list[0] || '';
      if (selected) {
        setCompanyName(selected);
        applyCompanyDates(selected, details);
      }

      const matched = details.find((d) => d.name.toLowerCase() === selected.toLowerCase());
      const dateNote = matched?.fromDate && matched?.toDate ? ` Period set to ${matched.fromDate} → ${matched.toDate}.` : '';
      setStatus({ connected: Boolean(res?.connected), message: `${res?.message || 'Connection checked.'}${dateNote}` });
    } catch (err: any) {
      setStatus({ connected: false, message: formatHumanSyncError(err).message });
    } finally {
      setBusy(false);
    }
  };

  const handleCompanySelect = (nextName: string) => {
    setCompanyName(nextName);
    applyCompanyDates(nextName, companyDetails);
  };

  const handlePullLive = async (overrideChunkDays?: number) => {
    const bridge = getDbBridge();
    if (!bridge?.fetchLiveImport) {
      onError('Live desktop import requires running the Windows desktop app.');
      return;
    }
    const effectiveChunkDays = overrideChunkDays ?? (chunkDays > 0 ? chunkDays : undefined);
    setBusy(true);
    setStatus(null);
    setProgress({
      step: 1,
      totalSteps: 7,
      stage: 'connect',
      detail: effectiveChunkDays
        ? `Connecting to localhost:${port} (${effectiveChunkDays}-day safe batches)...`
        : `Connecting to localhost:${port}...`
    });
    const unsubscribe = bridge.onLiveImportProgress
      ? bridge.onLiveImportProgress((p: LiveProgressState) => setProgress(p))
      : undefined;

    try {
      const res = await bridge.fetchLiveImport({
        port,
        companyName: companyName.trim() || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        chunkDays: effectiveChunkDays
      });
      if (!res?.success) {
        const parsedErr = formatHumanSyncError(res?.error);
        const canRetry = Boolean(res?.canRetrySmallerBatches || parsedErr.canRetrySmaller);
        setStatus({ connected: false, message: parsedErr.message, canRetrySmaller: canRetry });
        onError(parsedErr.message);
        return;
      }

      if (res.detectedFromDate && !fromDate) setFromDate(res.detectedFromDate);
      if (res.detectedToDate && !toDate) setToDate(res.detectedToDate);

      if (res.parsedBundle) {
        const merged = res.parsedBundle as TallyParsedBundle;
        merged.logs = [
          ...(merged.logs || []),
          `Pulled live data via localhost:${port}${res.companyName || companyName ? ` (${res.companyName || companyName})` : ''}.`
        ];
        onBundleReady(merged, `Live Sync (Port ${port})`);
        return;
      }

      const docs: Array<{ label: string; xml: string }> =
        Array.isArray(res.xmlDocuments) && res.xmlDocuments.length > 0
          ? res.xmlDocuments
          : [
              ...(res.mastersXml?.trim() ? [{ label: 'Live Masters', xml: res.mastersXml }] : []),
              ...(res.vouchersXml?.trim() ? [{ label: 'Live Daybook', xml: res.vouchersXml }] : [])
            ];

      const merged = mergeTallyXmlDocuments(docs);
      if (!merged) {
        onError('Local desktop server responded, but no masters or voucher records were returned.');
        return;
      }
      merged.logs = [
        ...merged.logs,
        `Pulled live data via localhost:${port}${res.companyName || companyName ? ` (${res.companyName || companyName})` : ''}.`
      ];
      onBundleReady(merged, `Live Sync (Port ${port})`);
    } catch (err: any) {
      const parsedErr = formatHumanSyncError(err);
      setStatus({ connected: false, message: parsedErr.message, canRetrySmaller: parsedErr.canRetrySmaller });
      onError(parsedErr.message);
    } finally {
      unsubscribe?.();
      setProgress(null);
      setBusy(false);
    }
  };
  // Renders Port/Company/Dates/BatchSize inputs, Test Connection, Pull Live Data, Cancel Sync, Retry in Smaller Batches, Progress & Status banners
```

---

### File 9: `electron/engine/tallyNodeXmlParser.ts` (Voucher parser excerpt lines 39–130)

```ts
function parseLedgerEntryBlock(entryBody: string): TallyParsedVoucherEntry | null {
  const ledgerName = readTopTagText(entryBody, 'LEDGERNAME') || readXmlTagText(entryBody, 'LEDGERNAME');
  if (!ledgerName) return null;
  const amtNum = parseTallyAmount(readTopTagText(entryBody, 'AMOUNT') || readXmlTagText(entryBody, 'AMOUNT'));
  const amountPaise = rupeesToPaise(Math.abs(amtNum));
  if (amountPaise === 0) return null;
  const deemedPos = (readTopTagText(entryBody, 'ISDEEMEDPOSITIVE') || readXmlTagText(entryBody, 'ISDEEMEDPOSITIVE')).toLowerCase();
  const isDr = amtNum < 0 || (amtNum === 0 && deemedPos === 'yes');
  const billRefs = extractEntryBillAllocations(entryBody);
  return billRefs.length > 0 ? { ledgerName, type: isDr ? 'Dr' : 'Cr', amountPaise, billRefs } : { ledgerName, type: isDr ? 'Dr' : 'Cr', amountPaise };
}

function parseVouchers(rawXml: string, fallbackDate: string): TallyParsedVoucher[] {
  const vouchers: TallyParsedVoucher[] = [];
  const voucherBlocks = extractXmlBlocks(rawXml, 'VOUCHER');
  voucherBlocks.forEach((vb, idx) => {
    const actionAttr = readXmlAttr(vb.attrs, 'ACTION').toLowerCase();
    if (readTopTagText(vb.body, 'ISDELETED').toLowerCase() === 'yes' || actionAttr === 'delete') return;
    const isOptional = readTopTagText(vb.body, 'ISOPTIONAL').toLowerCase() === 'yes';

    const rawType = readXmlAttr(vb.attrs, 'VCHTYPE') || readTopTagText(vb.body, 'VOUCHERTYPENAME') || 'Journal';
    if (/memorandum|reversing journal/i.test(rawType)) return;
    const voucherType = normalizeTallyVoucherType(rawType);
    const date = parseTallyDate(
      readTopTagText(vb.body, 'DATE') || readTopTagText(vb.body, 'EFFECTIVEDATE'),
      fallbackDate
    );
    const voucherNumber = readTopTagText(vb.body, 'VOUCHERNUMBER') || `IMP-${idx + 1}`;
    const isCancelled = readTopTagText(vb.body, 'ISCANCELLED').toLowerCase() === 'yes' || actionAttr === 'cancel';

    const directAll = extractXmlBlocks(vb.body, 'ALLLEDGERENTRIES.LIST');
    const directLed = directAll.length === 0 ? extractXmlBlocks(vb.body, 'LEDGERENTRIES.LIST') : [];
    const ledgerBlocks = directAll.length > 0 ? directAll : directLed;
    const entries: TallyParsedVoucherEntry[] = [];
    for (const lb of ledgerBlocks) {
      const parsed = parseLedgerEntryBlock(lb.body);
      if (parsed) entries.push(parsed);
    }

    const directAllInv = extractXmlBlocks(vb.body, 'ALLINVENTORYENTRIES.LIST');
    const directInv = directAllInv.length === 0 ? extractXmlBlocks(vb.body, 'INVENTORYENTRIES.LIST') : [];
    const invBlocks = directAllInv.length > 0 ? directAllInv : directInv;
    const inventoryEntries: TallyParsedInventoryEntry[] = [];
    const invAllocEntries: TallyParsedVoucherEntry[] = [];

    for (const ib of invBlocks) {
      const itemName = readTopTagText(ib.body, 'STOCKITEMNAME') || readXmlTagText(ib.body, 'STOCKITEMNAME');
      if (itemName) {
        const qtyParsed = parseTallyQtyAndUnit(
          readTopTagText(ib.body, 'BILLEDQTY') || readTopTagText(ib.body, 'ACTUALQTY') || readXmlTagText(ib.body, 'BILLEDQTY')
        );
        const itemGst = extractStockItemGstAndHsn(ib.body).gstRatePercent;
        inventoryEntries.push({
          itemName,
          godownName: readTopTagText(ib.body, 'GODOWNNAME') || readXmlTagText(ib.body, 'GODOWNNAME') || undefined,
          unitSymbol: qtyParsed.unitSymbol,
          qtyMilli: Math.abs(qtyParsed.qtyMilli),
          ratePaise: parseTallyRatePaise(readTopTagText(ib.body, 'RATE') || readXmlTagText(ib.body, 'RATE')),
          amountPaise: rupeesToPaise(Math.abs(parseTallyAmount(readTopTagText(ib.body, 'AMOUNT') || readXmlTagText(ib.body, 'AMOUNT')))),
          gstRatePercent: itemGst
        });
      }
      for (const ab of extractXmlBlocks(ib.body, 'ACCOUNTINGALLOCATIONS.LIST')) {
        const parsed = parseLedgerEntryBlock(ab.body);
        if (parsed) invAllocEntries.push(parsed);
      }
    }

    const totalDr = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    if (invAllocEntries.length > 0 && (entries.length <= 1 || totalDr !== totalCr)) {
      entries.push(...invAllocEntries);
    }
    if (entries.length === 0 && inventoryEntries.length === 0 && !isCancelled) return;
    const consolidated = consolidateParsedVoucher({ entries, inventoryEntries, voucherType });

    vouchers.push({
      guid: readTopTagText(vb.body, 'GUID') || undefined,
      voucherNumber,
      voucherType,
      date,
      referenceNo: readTopTagText(vb.body, 'REFERENCE') || undefined,
      narration: readTopTagText(vb.body, 'NARRATION') || '',
      partyLedgerName: readTopTagText(vb.body, 'PARTYLEDGERNAME') || undefined,
      isCancelled,
      isOptional,
      isInterState: consolidated.isInterState,
      subtotalPaise: consolidated.subtotalPaise,
      cgstPaise: consolidated.cgstPaise,
      sgstPaise: consolidated.sgstPaise,
      igstPaise: consolidated.igstPaise,
      roundOffPaise: consolidated.roundOffPaise,
      entries: consolidated.entries,
      inventoryEntries
    });
  });
  return vouchers;
}
```
