/**
 * gstr2bJsonParser.ts
 * ---------------------------------------------------------------------------
 * Strict GSTR-2B JSON parser.
 *  - Accepts the raw portal JSON object (already unzipped by caller).
 *  - Enforces GSTIN match against `expectedGstin`.
 *  - Converts every rupee amount to integer paise via `Math.round(x * 100)`.
 *  - Max 25 MB payload handled by caller (zipHelper / readFile guards).
 *  - Never throws on missing optional sections; returns parsed rows + warnings.
 *
 * Output is the common `ParsedGstr2bRecord` shape consumed by
 * `gstr2bMatcherEngine.ts` and `gstr2bCutoffEngine.ts`.
 * ---------------------------------------------------------------------------
 */
import type { StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export interface ParsedGstr2bRecord {
  gstin: string;
  supplierName: string | null;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: 'R' | 'DE' | 'SEZWP' | 'SEZWOP' | 'CR' | 'DR';
  invoiceValuePaise: number;
  taxableValuePaise: number;
  igstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  cessPaise: number;
  filingPeriod: string;
  docSection: 'B2B' | 'B2BA' | 'CDNR' | 'CDNRA' | 'ISD' | 'IMPG' | 'IMPS';
  itcAvailable: boolean;
}

export interface ParsedGstr2b {
  gstin: string;
  returnPeriod: string;
  generatedOn: string | null;
  records: ParsedGstr2bRecord[];
  warnings: StatutoryWarning[];
}

export interface ParseInput {
  json: unknown;
  expectedGstin: string;
}

function warn(
  code: string,
  title: string,
  message: string,
  citation?: string,
  severity: 'info' | 'warning' | 'danger' = 'warning',
): StatutoryWarning {
  return { code, severity, title, message, citation };
}

function paise(x: unknown): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
  return Math.round(x * 100);
}

function str(x: unknown): string {
  return typeof x === 'string' ? x : '';
}

/**
 * Flatten a `b2b[]` entry into per-invoice records. GSTR-2B nests items under
 * `inv[].itms[]`, so we fold them up per invoice.
 */
function foldB2b(entries: unknown[], gstin: string, filingPeriod: string, warnings: StatutoryWarning[]): ParsedGstr2bRecord[] {
  const out: ParsedGstr2bRecord[] = [];
  for (const e of entries) {
    if (!e || typeof e !== 'object') continue;
    const ctin = str((e as Record<string, unknown>).ctin);
    const cname = str((e as Record<string, unknown>).cname) || null;
    const invList = (e as Record<string, unknown>).inv;
    if (!Array.isArray(invList)) continue;
    for (const inv of invList) {
      if (!inv || typeof inv !== 'object') continue;
      const r = inv as Record<string, unknown>;
      const invoiceNo = str(r.inum);
      const invoiceDate = str(r.dt);
      const invoiceType = str(r.inv_typ) as ParsedGstr2bRecord['invoiceType'];
      const itms = r.itms;
      let taxable = 0, igst = 0, cgst = 0, sgst = 0, cess = 0;
      if (Array.isArray(itms)) {
        for (const it of itms) {
          const d = (it as Record<string, unknown>)?.itm_det;
          if (!d || typeof d !== 'object') continue;
          const dd = d as Record<string, unknown>;
          taxable += paise(dd.txval);
          igst += paise(dd.iamt);
          cgst += paise(dd.camt);
          sgst += paise(dd.samt);
          cess += paise(dd.csamt);
        }
      }
      const invoiceValue = paise(r.val);
      if (!invoiceNo || !invoiceDate) {
        warnings.push(warn(
          'GSTR2B_MISSING_FIELDS',
          'GSTR-2B invoice missing number/date',
          `Supplier ${ctin}: an invoice was skipped because invoice number or date is missing.`,
          'GSTR-2B schema',
          'warning',
        ));
        continue;
      }
      out.push({
        gstin: ctin || gstin,
        supplierName: cname,
        invoiceNo,
        invoiceDate,
        invoiceType,
        invoiceValuePaise: invoiceValue,
        taxableValuePaise: taxable,
        igstPaise: igst,
        cgstPaise: cgst,
        sgstPaise: sgst,
        cessPaise: cess,
        filingPeriod,
        docSection: 'B2B',
        itcAvailable: str(r.itc_avl) !== 'N' && str(r.rchrg) !== 'Y',
      });
    }
  }
  return out;
}

function foldCdnr(entries: unknown[], gstin: string, filingPeriod: string): ParsedGstr2bRecord[] {
  const out: ParsedGstr2bRecord[] = [];
  for (const e of entries) {
    if (!e || typeof e !== 'object') continue;
    const ctin = str((e as Record<string, unknown>).ctin);
    const cname = str((e as Record<string, unknown>).cname) || null;
    const ntList = (e as Record<string, unknown>).nt;
    if (!Array.isArray(ntList)) continue;
    for (const nt of ntList) {
      if (!nt || typeof nt !== 'object') continue;
      const r = nt as Record<string, unknown>;
      const invoiceNo = str(r.nt_num);
      const invoiceDate = str(r.nt_dt);
      const itms = r.itms;
      let taxable = 0, igst = 0, cgst = 0, sgst = 0, cess = 0;
      if (Array.isArray(itms)) {
        for (const it of itms) {
          const d = (it as Record<string, unknown>)?.itm_det;
          if (!d || typeof d !== 'object') continue;
          const dd = d as Record<string, unknown>;
          taxable += paise(dd.txval);
          igst += paise(dd.iamt);
          cgst += paise(dd.camt);
          sgst += paise(dd.samt);
          cess += paise(dd.csamt);
        }
      }
      const invoiceType = str(r.typ) === 'C' ? 'CR' : 'DR';
      out.push({
        gstin: ctin || gstin,
        supplierName: cname,
        invoiceNo,
        invoiceDate,
        invoiceType,
        invoiceValuePaise: paise(r.val),
        taxableValuePaise: taxable,
        igstPaise: igst,
        cgstPaise: cgst,
        sgstPaise: sgst,
        cessPaise: cess,
        filingPeriod,
        docSection: 'CDNR',
        itcAvailable: str(r.itc_avl) !== 'N',
      });
    }
  }
  return out;
}

export function parseGstr2bJson(input: ParseInput): ParsedGstr2b {
  const warnings: StatutoryWarning[] = [];
  const json = input.json;
  if (!json || typeof json !== 'object') {
    return {
      gstin: '',
      returnPeriod: '',
      generatedOn: null,
      records: [],
      warnings: [warn(
        'GSTR2B_INVALID_JSON',
        'GSTR-2B JSON invalid',
        'Input is not a parsed JSON object. Re-export from the portal.',
        'GSTR-2B schema',
        'danger',
      )],
    };
  }
  const root = json as Record<string, unknown>;
  const gstin = str(root.gstin);
  const rtnprd = str(root.rtnprd);
  const genDate = str(root.gendt) || null;

  if (!gstin) {
    warnings.push(warn(
      'GSTR2B_MISSING_GSTIN',
      'GSTR-2B missing GSTIN',
      'No top-level GSTIN in the JSON payload.',
      'GSTR-2B schema',
      'danger',
    ));
  } else if (gstin !== input.expectedGstin) {
    warnings.push(warn(
      'GSTR2B_GSTIN_MISMATCH',
      'GSTR-2B GSTIN mismatch',
      `File GSTIN ${gstin} does not match expected GSTIN ${input.expectedGstin}. ITC for the wrong GSTIN cannot be claimed.`,
      'Rule 36(4)',
      'danger',
    ));
    return { gstin, returnPeriod: rtnprd, generatedOn: genDate, records: [], warnings };
  }

  const docdata = root.docdata as Record<string, unknown> | undefined;
  const records: ParsedGstr2bRecord[] = [];

  if (docdata) {
    const b2b = docdata.b2b;
    if (Array.isArray(b2b)) records.push(...foldB2b(b2b, gstin, rtnprd, warnings));
    const b2ba = docdata.b2ba;
    if (Array.isArray(b2ba)) {
      for (const r of foldB2b(b2ba, gstin, rtnprd, warnings)) {
        r.docSection = 'B2BA';
        records.push(r);
      }
    }
    const cdnr = docdata.cdnr;
    if (Array.isArray(cdnr)) records.push(...foldCdnr(cdnr, gstin, rtnprd));
    const cdnra = docdata.cdnra;
    if (Array.isArray(cdnra)) {
      for (const r of foldCdnr(cdnra, gstin, rtnprd)) {
        r.docSection = 'CDNRA';
        records.push(r);
      }
    }
  }

  return { gstin, returnPeriod: rtnprd, generatedOn: genDate, records, warnings };
}
