import type { Bp, Field, Paise, QtyMilli, ScanInvoice, ScanLine } from '../../../scan-engine/src/core/types';
import { parseQty, rupeesToPaise } from '../../utils/formatters';

export type MappedColumnKey = 'description' | 'hsn' | 'qty' | 'rate' | 'amount' | 'gstRate';

export interface ColumnMapping {
  description: number;
  hsn: number;
  qty: number;
  rate: number;
  amount: number;
  gstRate: number;
}

export interface TabularInvoiceMeta {
  fileName: string;
  supplierName: string;
  supplierGstin: string;
  invoiceNo: string;
  invoiceDateIso: string;
  companyStateCode?: string;
}

export function parseCsvMatrix(csvText: string): { headers: string[]; rows: string[][] } {
  const lines = csvText.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const matrix = lines.map(parseLine);
  const width = Math.max(...matrix.map((r) => r.length));
  const pad = (r: string[]) => Array.from({ length: width }, (_, idx) => r[idx] || '');
  const headers = pad(matrix[0]).map((h, i) => h || `Column ${i + 1}`);
  const rows = matrix.slice(1).map(pad).filter((r) => r.some((c) => c !== ''));
  return { headers, rows };
}

export function guessColumnMapping(headers: string[]): ColumnMapping {
  const findCol = (patterns: RegExp[]): number => {
    for (const re of patterns) {
      const idx = headers.findIndex((h) => re.test(h.trim()));
      if (idx >= 0) return idx;
    }
    return -1;
  };
  return {
    description: findCol([/item|desc|product|particular|goods|name/i]),
    hsn: findCol([/hsn|sac/i]),
    qty: findCol([/qty|quantity|nos|pcs|units/i]),
    rate: findCol([/rate|price|unit\s*price/i]),
    amount: findCol([/taxable|amount|value|total/i]),
    gstRate: findCol([/gst|tax\s*%|rate\s*%|igst/i]),
  };
}

function okField<T>(value: T | null, raw?: string): Field<T> {
  return {
    value,
    confidence: value === null || value === '' ? 0 : 1,
    status: value === null || value === '' ? 'missing' : 'ok',
    raw,
  };
}

export function tabularRowsToScanInvoice(
  rows: string[][],
  mapping: ColumnMapping,
  meta: TabularInvoiceMeta
): ScanInvoice {
  const supplierState = meta.supplierGstin.trim().length >= 2 ? meta.supplierGstin.trim().slice(0, 2) : (meta.companyStateCode || '');
  const companyState = meta.companyStateCode || supplierState;
  const isInter = Boolean(supplierState && companyState && supplierState !== companyState);

  const scanLines: ScanLine[] = [];
  let taxableTotal: Paise = 0;
  let cgstTotal: Paise = 0;
  let sgstTotal: Paise = 0;
  let igstTotal: Paise = 0;

  rows.forEach((row, idx) => {
    const desc = mapping.description >= 0 ? (row[mapping.description] || '').trim() : '';
    const hsn = mapping.hsn >= 0 ? (row[mapping.hsn] || '').trim() : '';
    const qtyRaw = mapping.qty >= 0 ? row[mapping.qty] || '1' : '1';
    const rateRaw = mapping.rate >= 0 ? row[mapping.rate] || '0' : '0';
    const amtRaw = mapping.amount >= 0 ? row[mapping.amount] || '' : '';
    const gstRaw = mapping.gstRate >= 0 ? row[mapping.gstRate] || '0' : '0';

    if (!desc && !amtRaw && !rateRaw) return;

    let qtyMilli: QtyMilli = 1000;
    try {
      qtyMilli = parseQty(qtyRaw) || 1000;
    } catch {
      qtyMilli = 1000;
    }
    const ratePaise: Paise = rupeesToPaise(rateRaw);
    const parsedAmt = amtRaw ? rupeesToPaise(amtRaw) : Math.round((qtyMilli * ratePaise) / 1000);
    const gstPct = parseFloat(gstRaw.replace(/[^0-9.]/g, '')) || 0;
    const gstRateBp: Bp = Math.round(gstPct * 100);
    const taxPaise: Paise = Math.round((parsedAmt * gstRateBp) / 10000);
    const cgst: Paise = isInter ? 0 : Math.floor(taxPaise / 2);
    const sgst: Paise = isInter ? 0 : taxPaise - cgst;
    const igst: Paise = isInter ? taxPaise : 0;
    const lineTotal: Paise = parsedAmt + taxPaise;

    taxableTotal += parsedAmt;
    cgstTotal += cgst;
    sgstTotal += sgst;
    igstTotal += igst;

    scanLines.push({
      lineNo: scanLines.length + 1,
      description: okField(desc || `Item ${idx + 1}`, desc),
      hsn: okField(hsn || null, hsn),
      qtyMilli: okField(qtyMilli, qtyRaw),
      unit: okField<string>(null),
      ratePaise: okField(ratePaise, rateRaw),
      discountPaise: okField(0),
      taxableValuePaise: okField(parsedAmt, amtRaw),
      gstRateBp: okField(gstRateBp, gstRaw),
      cgstPaise: okField(cgst),
      sgstPaise: okField(sgst),
      igstPaise: okField(igst),
      cessPaise: okField(0),
      amountPaise: okField(lineTotal),
    });
  });

  const grandTotal = taxableTotal + cgstTotal + sgstTotal + igstTotal;
  const gstinClean = meta.supplierGstin.trim().toUpperCase();

  return {
    id: `csv_${Date.now()}`,
    kind: 'tax_invoice',
    direction: 'purchase',
    pages: [1, 1],
    supplier: {
      name: okField(meta.supplierName.trim() || null, meta.supplierName),
      gstin: okField(gstinClean || null, gstinClean),
      pan: okField(gstinClean.length === 15 ? gstinClean.slice(2, 12) : null),
      stateCode: okField(supplierState || null, supplierState),
    },
    buyer: {
      name: okField<string>(null),
      gstin: okField<string>(null),
      pan: okField<string>(null),
      stateCode: okField<string>(companyState || null),
    },
    invoiceNo: okField(meta.invoiceNo.trim() || null, meta.invoiceNo),
    invoiceDate: okField(meta.invoiceDateIso || null, meta.invoiceDateIso),
    placeOfSupplyState: okField(companyState || null, companyState),
    reverseCharge: false,
    taxMode: isInter ? 'inter' : 'intra',
    priceIncludesTax: false,
    lines: scanLines,
    charges: [],
    totals: {
      taxableTotal: okField(taxableTotal),
      cgst: okField(cgstTotal),
      sgst: okField(sgstTotal),
      igst: okField(igstTotal),
      cess: okField(0),
      roundOff: okField(0),
      grandTotal: okField(grandTotal),
      amountInWords: okField(grandTotal),
    },
    issues: [],
    status: 'needs_attention',
  };
}

export function csvToScanInvoice(csvText: string, meta: TabularInvoiceMeta): ScanInvoice {
  const { headers, rows } = parseCsvMatrix(csvText);
  const mapping = guessColumnMapping(headers);
  return tabularRowsToScanInvoice(rows, mapping, meta);
}
