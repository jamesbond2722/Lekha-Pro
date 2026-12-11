import { rupeesToPaise } from '../utils/formatters';
import { finalizeParsedBundle } from './tallyBundleMerger';
import {
  SPREADSHEET_FIELDS,
  getSpreadsheetTemplateCsv,
  type FieldSpec,
  type SpreadsheetImportKind,
  type SpreadsheetSoftwarePreset
} from './spreadsheetTemplates';
import type {
  TallyParsedBundle,
  TallyParsedLedger,
  TallyParsedStockItem,
  TallyParsedUnit,
  TallyParsedVoucher
} from '../shared/tallyImportTypes';

export { SPREADSHEET_FIELDS, getSpreadsheetTemplateCsv };
export type { FieldSpec, SpreadsheetImportKind, SpreadsheetSoftwarePreset };

export interface ParsedSpreadsheetTable {
  delimiter: ',' | '\t';
  headers: string[];
  rows: string[][];
}

export type ColumnMapping = Record<string, string>;

function parseDelimitedLine(line: string, delimiter: ',' | '\t'): string[] {
  if (delimiter === '\t') return line.split('\t').map((c) => c.trim());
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
}

export function parseSpreadsheetText(rawText: string): ParsedSpreadsheetTable {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return { delimiter: ',', headers: [], rows: [] };
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { delimiter: ',', headers: [], rows: [] };
  const firstLine = lines[0];
  const delimiter: ',' | '\t' = firstLine.includes('\t') ? '\t' : ',';
  const headers = parseDelimitedLine(firstLine, delimiter).map((h, i) => h || `Column ${i + 1}`);
  const rows = lines.slice(1).map((line) => parseDelimitedLine(line, delimiter));
  return { delimiter, headers, rows };
}

export function autoDetectColumnMap(
  headers: string[],
  kind: SpreadsheetImportKind,
  preset: SpreadsheetSoftwarePreset = 'auto'
): ColumnMapping {
  const map: ColumnMapping = {};
  const specs = SPREADSHEET_FIELDS[kind];
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  const presetOverrides: Partial<Record<SpreadsheetSoftwarePreset, Record<string, string[]>>> = {
    zoho: { name: ['Contact Name', 'Account Name'], parent: ['Contact Type'], openingBalance: ['Opening Balance'], gstin: ['GST Identification Number (GSTIN)'] },
    vyapar: { name: ['Name', 'Item Name'], phone: ['Phone No.'], openingBalance: ['Opening Balance'], gstin: ['GSTIN'], openingQty: ['Opening Stock'] },
    busy: { name: ['Name', 'Item'], parent: ['Parent Group', 'Group'], openingBalance: ['Op. Bal.'], gstin: ['GSTIN / UIN'] },
    tally_excel: { name: ['Particulars', 'Name'], parent: ['Under', 'Group'], openingBalance: ['Opening Balance'] }
  };

  for (const field of specs) {
    const extra = presetOverrides[preset]?.[field.key] || [];
    const candidates = [...extra, ...field.aliases, field.key].map(norm);
    const exact = headers.find((h) => candidates.includes(norm(h)));
    if (exact) {
      map[field.key] = exact;
      continue;
    }
    const fuzzy = headers.find((h) => candidates.some((c) => c.length >= 3 && norm(h).includes(c)));
    if (fuzzy) map[field.key] = fuzzy;
  }
  return map;
}

const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

export function normalizeSpreadsheetDate(raw: string, fallback = '2026-04-01'): string {
  const v = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const dmy = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  const dMonY = v.match(/^(\d{1,2})[-\s]([a-zA-Z]{3})[-\s](\d{2,4})$/);
  if (dMonY && MONTHS[dMonY[2].toLowerCase()]) {
    const yr = dMonY[3].length === 2 ? `20${dMonY[3]}` : dMonY[3];
    return `${yr}-${MONTHS[dMonY[2].toLowerCase()]}-${dMonY[1].padStart(2, '0')}`;
  }
  return fallback;
}

function cleanRupeeNumber(raw: string): { paise: number; drCrHint?: 'Dr' | 'Cr' } {
  const txt = (raw || '').replace(/[,₹\s]/g, '').trim();
  if (!txt) return { paise: 0 };
  const crHint = /cr$/i.test(txt);
  const drHint = /dr$/i.test(txt);
  const numStr = txt.replace(/(cr|dr)$/i, '');
  const negative = numStr.startsWith('-');
  const absPaise = rupeesToPaise(negative ? numStr.slice(1) : numStr);
  return { paise: absPaise, drCrHint: crHint ? 'Cr' : drHint || negative ? 'Dr' : undefined };
}

function mapPartyGroup(rawGroup: string): string {
  const g = (rawGroup || '').trim();
  const l = g.toLowerCase();
  if (!g) return 'Sundry Debtors';
  if (/customer|debtor|receivable|buyer/.test(l)) return 'Sundry Debtors';
  if (/vendor|supplier|creditor|payable/.test(l)) return 'Sundry Creditors';
  if (/bank/.test(l)) return 'Bank Accounts';
  if (/cash/.test(l)) return 'Cash-in-Hand';
  if (/expense/.test(l)) return 'Indirect Expenses';
  if (/income|revenue|sales/.test(l)) return 'Sales Accounts';
  return g;
}

export function buildBundleFromSpreadsheet(
  table: ParsedSpreadsheetTable,
  kind: SpreadsheetImportKind,
  columnMap: ColumnMapping,
  companyName?: string
): TallyParsedBundle {
  const colIdx = new Map<string, number>();
  table.headers.forEach((h, i) => colIdx.set(h, i));
  const cell = (row: string[], key: string): string => {
    const hdr = columnMap[key];
    if (!hdr) return '';
    const idx = colIdx.get(hdr);
    return idx === undefined ? '' : (row[idx] || '').trim();
  };

  const ledgers: TallyParsedLedger[] = [];
  const stockItems: TallyParsedStockItem[] = [];
  const unitsMap = new Map<string, TallyParsedUnit>();
  const vouchers: TallyParsedVoucher[] = [];

  if (kind === 'ledgers') {
    for (const row of table.rows) {
      const name = cell(row, 'name');
      if (!name) continue;
      const parent = mapPartyGroup(cell(row, 'parent'));
      const parsedBal = cleanRupeeNumber(cell(row, 'openingBalance'));
      const explicitType = cell(row, 'openingType').toLowerCase();
      const defaultType: 'Dr' | 'Cr' = /creditor|liability|income|sales/i.test(parent) ? 'Cr' : 'Dr';
      const openingBalanceType: 'Dr' | 'Cr' =
        explicitType === 'cr' || explicitType === 'credit'
          ? 'Cr'
          : explicitType === 'dr' || explicitType === 'debit'
            ? 'Dr'
            : parsedBal.drCrHint || defaultType;

      ledgers.push({
        name,
        parent,
        openingBalancePaise: parsedBal.paise,
        openingBalanceType,
        gstin: cell(row, 'gstin') || undefined,
        state: cell(row, 'state') || undefined,
        city: cell(row, 'city') || undefined,
        pincode: cell(row, 'pincode') || undefined,
        address: cell(row, 'address') || undefined,
        phone: cell(row, 'phone') || undefined,
        email: cell(row, 'email') || undefined,
        pan: cell(row, 'pan') || undefined
      });
    }
  } else if (kind === 'stock') {
    for (const row of table.rows) {
      const name = cell(row, 'name');
      if (!name) continue;
      const unitSymbol = cell(row, 'unitSymbol') || 'PCS';
      unitsMap.set(unitSymbol, { symbol: unitSymbol, decimalPlaces: 0 });
      const qtyNum = parseFloat(cell(row, 'openingQty').replace(/,/g, '') || '0') || 0;
      const openingQtyMilli = Math.max(0, Math.round(qtyNum * 1000));
      let openingRatePaise = cleanRupeeNumber(cell(row, 'openingRate')).paise;
      let openingValuePaise = cleanRupeeNumber(cell(row, 'openingValue')).paise;
      if (openingValuePaise === 0 && openingRatePaise > 0 && openingQtyMilli > 0) {
        openingValuePaise = Math.round((openingRatePaise * openingQtyMilli) / 1000);
      } else if (openingRatePaise === 0 && openingValuePaise > 0 && openingQtyMilli > 0) {
        openingRatePaise = Math.round((openingValuePaise * 1000) / openingQtyMilli);
      }
      stockItems.push({
        name,
        parentGroup: cell(row, 'parentGroup') || 'Primary',
        unitSymbol,
        hsnCode: cell(row, 'hsnCode') || '9999',
        gstRatePercent: parseFloat(cell(row, 'gstRatePercent') || '0') || 0,
        openingQtyMilli,
        openingRatePaise,
        openingValuePaise
      });
    }
  } else if (kind === 'vouchers') {
    const ledgerSet = new Set<string>();
    const ensureLedger = (name: string, parent: string) => {
      if (!name || ledgerSet.has(name.toLowerCase())) return;
      ledgerSet.add(name.toLowerCase());
      ledgers.push({ name, parent, openingBalancePaise: 0, openingBalanceType: 'Dr' });
    };
    table.rows.forEach((row, idx) => {
      const partyName = cell(row, 'partyName');
      const vchNo = cell(row, 'voucherNumber') || `IMP-${idx + 1}`;
      if (!partyName) return;
      const rawType = cell(row, 'voucherType').toLowerCase();
      const voucherType = rawType.includes('purch') ? 'Purchase' : rawType.includes('rec') ? 'Receipt' : rawType.includes('pay') ? 'Payment' : 'Sales';
      const taxable = cleanRupeeNumber(cell(row, 'taxableAmount')).paise;
      const cgst = cleanRupeeNumber(cell(row, 'cgstAmount')).paise;
      const sgst = cleanRupeeNumber(cell(row, 'sgstAmount')).paise;
      const igst = cleanRupeeNumber(cell(row, 'igstAmount')).paise;
      const grand = cleanRupeeNumber(cell(row, 'totalAmount')).paise || taxable + cgst + sgst + igst;
      if (grand <= 0) return;

      const baseAmount = taxable > 0 && taxable <= grand ? taxable : grand - (cgst + sgst + igst);
      const isSale = voucherType === 'Sales';
      const entries: TallyParsedVoucher['entries'] = [];
      if (isSale || voucherType === 'Purchase') {
        const partyGroup = isSale ? 'Sundry Debtors' : 'Sundry Creditors';
        const contraLedger = isSale ? 'Sales Accounts' : 'Purchase Accounts';
        ensureLedger(partyName, partyGroup);
        ensureLedger(contraLedger, isSale ? 'Sales Accounts' : 'Purchase Accounts');
        entries.push({ ledgerName: partyName, type: isSale ? 'Dr' : 'Cr', amountPaise: grand });
        if (baseAmount > 0) entries.push({ ledgerName: contraLedger, type: isSale ? 'Cr' : 'Dr', amountPaise: baseAmount });
        if (cgst > 0) { const n = isSale ? 'Output CGST' : 'Input CGST'; ensureLedger(n, 'Duties & Taxes'); entries.push({ ledgerName: n, type: isSale ? 'Cr' : 'Dr', amountPaise: cgst }); }
        if (sgst > 0) { const n = isSale ? 'Output SGST' : 'Input SGST'; ensureLedger(n, 'Duties & Taxes'); entries.push({ ledgerName: n, type: isSale ? 'Cr' : 'Dr', amountPaise: sgst }); }
        if (igst > 0) { const n = isSale ? 'Output IGST' : 'Input IGST'; ensureLedger(n, 'Duties & Taxes'); entries.push({ ledgerName: n, type: isSale ? 'Cr' : 'Dr', amountPaise: igst }); }
      } else {
        const cashName = 'Cash';
        ensureLedger(partyName, voucherType === 'Receipt' ? 'Sundry Debtors' : 'Sundry Creditors');
        ensureLedger(cashName, 'Cash-in-Hand');
        entries.push({ ledgerName: voucherType === 'Receipt' ? cashName : partyName, type: 'Dr', amountPaise: grand });
        entries.push({ ledgerName: voucherType === 'Receipt' ? partyName : cashName, type: 'Cr', amountPaise: grand });
      }
      vouchers.push({
        guid: `csv_${vchNo}_${idx}`,
        voucherNumber: vchNo,
        voucherType,
        date: normalizeSpreadsheetDate(cell(row, 'date')),
        partyLedgerName: partyName,
        narration: cell(row, 'narration') || `${voucherType} imported from spreadsheet`,
        isCancelled: false,
        isInterState: igst > 0,
        entries,
        inventoryEntries: [],
        totalAmountPaise: grand
      });
    });
  }

  return finalizeParsedBundle({
    companyName,
    groups: [],
    units: Array.from(unitsMap.values()),
    stockGroups: [],
    godowns: [],
    ledgers,
    stockItems,
    vouchers,
    logs: [`Parsed ${table.rows.length} spreadsheet row(s) as ${kind} (CSV/Excel import).`]
  });
}
