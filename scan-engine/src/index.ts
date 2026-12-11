// path: src/index.ts
import type {
  OcrDocument, CompanyContext, ScanResult, ScanInvoice, PurchaseVoucherDraft, Issue,
} from './core/types';
import { fixRotation, deskewPage } from './layout/skew';
import { layoutLines } from './layout/lines';
import { segmentPage } from './layout/zones';
import { classifyDocument } from './classify/kind';
import { splitIntoInvoices } from './classify/split';
import { detectCopies } from './classify/copies';
import { detectDirection } from './classify/direction';
import { extractFirstPage } from './extract/index';
import { findTableHeader } from './extract/tableHeader';
import { findTableEnd } from './extract/tableEnd';
import { splitRows } from './extract/rows';
import { extractLines } from './extract/table';
import { extractTotals } from './extract/totals';
import { runAllChecks } from './verify/checks';
import { attemptRepairs } from './verify/repair';
import { finalStatus } from './verify/score';
import { matchSupplier } from './match/supplier';
import { matchItem } from './match/items';
import { findDuplicate } from './match/duplicates';
import { buildPurchaseDraft } from './draft/purchaseDraft';
import { checkPeriod } from './draft/periodRules';
import { collectBlockers } from './draft/blockers';

interface StageError {
  stage: string;
  message: string;
}

function stage<T>(name: string, errors: StageError[], fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch (e) {
    errors.push({ stage: name, message: e instanceof Error ? e.message : String(e) });
    return fallback;
  }
}

export function analyzeDocument(doc: OcrDocument, company: CompanyContext): ScanResult {
  const stageErrors: StageError[] = [];
  const globalIssues: Issue[] = [];

  const prepared = stage('prepare', stageErrors, () => {
    const pages = doc.pages.map(p => {
      const rot = (p.rotationDeg ?? 0);
      const fixed = rot !== 0 ? fixRotation(p, rot) : p;
      return deskewPage(fixed);
    });
    return { ...doc, pages };
  }, doc);

  const perPageLines = prepared.pages.map(p => stage('lines', stageErrors, () => layoutLines(p).lines, []));
  const perPageZones = prepared.pages.map((p, i) =>
    stage('zones', stageErrors, () => segmentPage(p, { lines: perPageLines[i] }), { lines: perPageLines[i] } as any));

  const kind = stage('classify', stageErrors, () => classifyDocument(prepared.pages), {
    kind: 'unknown' as const, confidence: 0, evidence: [], scores: {} as any,
  });

  if (kind.kind === 'proforma' || kind.kind === 'quotation' || kind.kind === 'purchase_order' || kind.kind === 'delivery_challan' || kind.kind === 'bank_statement' || kind.kind === 'eway_bill') {
    globalIssues.push({
      code: 'REFUSED_KIND', severity: 'block',
      message: `Document classified as ${kind.kind}; refusing to build a purchase entry.`,
    });
    return { documentId: doc.id, invoices: [], ignoredPages: [], issues: globalIssues };
  }

  const splitRes = stage('split', stageErrors, () => splitIntoInvoices(prepared.pages), {
    segments: prepared.pages.length ? [{ start: 0, end: prepared.pages.length - 1, pages: [0], kind: kind.kind, invoiceNo: null, confidence: 0, evidence: [] }] : [],
    ignored: [], issues: [], infos: [],
  });

  const copies = stage('copies', stageErrors, () => detectCopies(prepared.pages), { dropIndices: [] } as any);

  const invoices: ScanInvoice[] = [];
  for (const r of splitRes.segments) {
    if (copies.dropIndices?.includes(r.start)) continue;
    const pageZones = perPageZones.slice(r.start, r.end + 1);
    const pageLines = perPageLines.slice(r.start, r.end + 1);

    const headerByPage = pageZones.map((z, i) =>
      stage('tableHeader', stageErrors, () => findTableHeader(prepared.pages[i + r.start], z), null));
    const endByPage = pageZones.map((z, i) => headerByPage[i]
      ? stage('tableEnd', stageErrors, () => findTableEnd(prepared.pages[i + r.start], headerByPage[i]!, z), { endLineIndex: pageLines[i].length, reason: 'fallback', issues: [] })
      : { endLineIndex: pageLines[i].length, reason: 'no_header', issues: [] });

    const allLines = pageLines.flat();
    const firstHeader = headerByPage.find(h => !!h);
    const firstEnd = endByPage[0];

    const hp = stage('headerParties', stageErrors, () =>
      extractFirstPage(prepared.pages[r.start], company, undefined, pageZones[0]),
      {
        invoiceNo: nullField<string>(), invoiceDate: nullField<string>(), dueDate: nullField<string>(),
        placeOfSupply: nullField<string>(), reverseCharge: { value: false, confidence: 0, status: 'missing' as const },
        irn: nullField<string>(), supplier: emptyParty(), buyer: emptyParty(), consignee: null, issues: [],
      });

    const invoiceNo = hp.invoiceNo;
    const invoiceDate = hp.invoiceDate;
    const placeOfSupply = hp.placeOfSupply;
    const reverseCharge = Boolean(hp.reverseCharge.value);
    const irn = hp.irn;

    const rows = firstHeader
      ? stage('rows', stageErrors, () => splitRows(prepared.pages[r.start], firstHeader, firstEnd, allLines), { rows: [], issues: [] })
      : { rows: [], issues: [] };

    const lines = firstHeader
      ? stage('lines-extract', stageErrors, () => extractLines(rows.rows, firstHeader), { lines: [], issues: [] })
      : { lines: [], issues: [] };

    const totals = stage('totals', stageErrors, () => extractTotals(pageZones[pageZones.length - 1]), {
      totals: emptyTotals(), issues: [],
    });

    const taxMode = stage('taxMode', stageErrors, () =>
      computeTaxMode(hp.supplier, placeOfSupply), 'unknown' as const);

    const direction = stage('direction', stageErrors, () =>
      detectDirection({ supplier: hp.supplier.gstin.value, buyer: hp.buyer.gstin.value }, { gstin: company.gstin, name: company.name }).direction,
      'unknown' as const);

    const baseInvoice: ScanInvoice = {
      id: `${doc.id}-${r.start}`,
      kind: kind.kind === 'unknown' ? 'tax_invoice' : kind.kind,
      direction,
      pages: [r.start + 1, r.end + 1],
      supplier: hp.supplier,
      buyer: hp.buyer,
      invoiceNo, invoiceDate, placeOfSupplyState: placeOfSupply,
      reverseCharge,
      irn,
      taxMode,
      priceIncludesTax: false,
      lines: lines.lines,
      charges: [],
      totals: totals.totals,
      issues: [...hp.issues, ...rows.issues, ...lines.issues, ...totals.issues],
      status: 'needs_attention',
    };

    const checkInput = {
      invoice: baseInvoice,
      companyGstin: company.gstin,
      fyStart: company.fyStart,
      fyEnd: company.fyEnd,
      today: company.today,
      lockedBefore: company.lockedBefore,
    };
    const checkRun = stage('checks', stageErrors, () => runAllChecks(checkInput), { results: [], issues: [] });
    let workingInvoice = baseInvoice;
    if (checkRun.results.some(r => !r.passed && r.issues.some(i => i.severity === 'block'))) {
      const repaired = stage('repair', stageErrors, () => attemptRepairs({ ...checkInput, invoice: baseInvoice }), null);
      if (repaired && repaired.accepted) {
        workingInvoice = { ...repaired.invoice, issues: [...repaired.invoice.issues, ...repaired.issues] };
      }
    }
    const finalCheck = stage('checks-final', stageErrors, () => runAllChecks({ ...checkInput, invoice: workingInvoice }), { results: [], issues: [] });
    const score = finalStatus(workingInvoice, finalCheck.results);
    workingInvoice = { ...workingInvoice, status: score.status, issues: [...workingInvoice.issues, ...score.reasons, ...finalCheck.issues] };
    invoices.push(workingInvoice);
  }

  if (invoices.length === 0 && globalIssues.length === 0) {
    globalIssues.push({
      code: 'NO_INVOICE_CONTENT', severity: 'warn',
      message: 'No readable invoice pages were found in this document.',
    });
  }

  for (const e of stageErrors) {
    globalIssues.push({
      code: 'STAGE_FAILED', severity: 'warn',
      message: `Stage ${e.stage} failed: ${e.message}`,
    });
  }

  return {
    documentId: doc.id,
    invoices,
    ignoredPages: [],
    issues: globalIssues,
  };
}

export function buildDrafts(
  result: ScanResult,
  company: CompanyContext,
  opts: { fileHash?: string } = {},
): { invoiceId: string; draft: PurchaseVoucherDraft | null; reason?: string }[] {
  const out: { invoiceId: string; draft: PurchaseVoucherDraft | null; reason?: string }[] = [];
  for (const inv of result.invoices) {
    if (inv.status === 'blocked') {
      out.push({ invoiceId: inv.id, draft: null, reason: 'blocked' });
      continue;
    }
    const sm = matchSupplier(inv.supplier, company.ledgers);
    const im = inv.lines.map(l => matchItem(l, company.items));
    const dup = findDuplicate(inv, company.knownInvoices, opts.fileHash);
    const period = checkPeriod(inv.invoiceDate.value ?? company.today, company);
    const blockers = collectBlockers({ invoice: inv, supplierMatch: sm, duplicate: dup, period });
    const draft = buildPurchaseDraft({
      invoice: inv, company, supplierMatch: sm, itemMatches: im,
      attachmentHash: opts.fileHash ?? '', blockedBy: blockers,
    });
    out.push({ invoiceId: inv.id, draft });
  }
  return out;
}

export { learnFromCorrection as learn } from './match/templates';

function emptyParty() {
  return {
    name: nullField<string>(),
    gstin: nullField<string>(),
    pan: nullField<string>(),
    stateCode: nullField<string>(),
  };
}

function nullField<T>(): import('./core/types').Field<T> {
  return { value: null, confidence: 0, status: 'missing' };
}

function emptyTotals(): import('./core/types').Totals {
  return {
    taxableTotal: nullField(), cgst: nullField(), sgst: nullField(), igst: nullField(),
    cess: nullField(), roundOff: nullField(), grandTotal: nullField(), amountInWords: nullField(),
  };
}

function computeTaxMode(supplier: import('./core/types').Party, pos: import('./core/types').Field<string>): import('./core/types').TaxMode {
  const s = supplier.stateCode.value;
  const p = pos.value ?? s;
  if (!s || !p) return 'unknown';
  return s === p ? 'intra' : 'inter';
}
