import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../../db/types';
import { packZip } from './zipHelper';
import { generateTrialBalanceReport } from '../reports/trialBalanceReport';
import { generateBalanceSheetReport } from '../reports/balanceSheetReport';
import { generateProfitAndLossReport } from '../reports/pnlReport';
import { generateIcaiBalanceSheetReport } from '../reports/icaiReports';
import { generateIcaiProfitAndLossReport } from '../reports/icaiPnlReport';
import { generateGstr1Summary } from '../gst/gstr1Engine';
import { generateGstr3bSummary } from '../gst/gstr3bEngine';
import { getBillsOutstandingReport } from '../vouchers/billTrackingEngine';
import { getRecentEditLogsQuery, verifyEditLogChainQuery } from '../../db/queries/editLogQueries';
import { generateDayBookReport } from '../reports/dayBookReport';
import { buildCaAuditWorkbookBytes } from './auditorWorkbookBuilder';

export interface AuditorPackOptions {
  companyName?: string;
  fromDate: string;
  toDate: string;
  outputPath: string;
}

export interface AuditorPackResult {
  filePath: string;
  fileCount: number;
  sizeBytes: number;
  filesIncluded: string[];
  editLogValid: boolean;
  tbBalanced: boolean;
}

function fmtPaise(p: number): string {
  const abs = Math.round(Math.abs(p || 0));
  const sign = p < 0 ? '-' : '';
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  return [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
}

export function resolveAuditorPackRange(
  db: SqliteDatabase,
  opts?: { companyName?: string; fromDate?: string; toDate?: string }
): { companyName: string; fromDate: string; toDate: string } {
  const settings = db
    .prepare('SELECT company_name, financial_year_start, financial_year_end FROM settings LIMIT 1')
    .get() as
    | { company_name?: string; financial_year_start?: string; financial_year_end?: string }
    | undefined;
  let activeFy: { start_date?: string; end_date?: string } | undefined;
  try {
    activeFy = db
      .prepare("SELECT start_date, end_date FROM financial_years WHERE status = 'open' ORDER BY start_date DESC LIMIT 1")
      .get() as typeof activeFy;
  } catch {
    activeFy = undefined;
  }
  return {
    companyName: opts?.companyName || settings?.company_name || 'LekhaPro Company',
    fromDate: opts?.fromDate || settings?.financial_year_start || activeFy?.start_date || '2026-04-01',
    toDate: opts?.toDate || settings?.financial_year_end || activeFy?.end_date || '2027-03-31'
  };
}

export function generateAuditorPackZip(
  db: SqliteDatabase,
  options: AuditorPackOptions
): AuditorPackResult {
  const { fromDate, toDate, outputPath } = options;
  const settings = db.prepare('SELECT company_name, gstin FROM settings LIMIT 1').get() as
    | { company_name?: string; gstin?: string }
    | undefined;
  const companyName = options.companyName || settings?.company_name || 'LekhaPro Company';
  const gstin = settings?.gstin || 'UNREGISTERED';
  const filingPeriod = `${toDate.slice(5, 7)}${toDate.slice(0, 4)}`;

  const tb = generateTrialBalanceReport(db, { fromDate, toDate });
  const pnlT = generateProfitAndLossReport(db, { fromDate, toDate });
  const bsT = generateBalanceSheetReport(db, { fromDate, toDate }, pnlT);
  const icaiBs = generateIcaiBalanceSheetReport(db, { fromDate, toDate });
  const icaiPnl = generateIcaiProfitAndLossReport(db, { fromDate, toDate });
  const gstr1 = generateGstr1Summary(db, { filingPeriod, fromDate, toDate });
  const gstr3b = generateGstr3bSummary(db, { filingPeriod, fromDate, toDate });
  const bills = getBillsOutstandingReport(db, { type: 'all', asOnDate: toDate });
  const editChain = verifyEditLogChainQuery(db);
  const editLogs = getRecentEditLogsQuery(db, { limit: 1000 });
  const dayBookDetailed = generateDayBookReport(db, { fromDate, toDate, sortOrder: 'date_asc' });
  const caWorkbookBytes = buildCaAuditWorkbookBytes({
    companyName,
    gstin,
    fromDate,
    toDate,
    tbBalanced: tb.isBalanced,
    editLogValid: editChain.isValid,
    trialBalance: tb,
    icaiBsLines: icaiBs.lines.map((l) => ({ label: l.label, amountPaise: l.currentAmountPaise, isTotal: /TOT/i.test(l.lineCode) })),
    icaiPnlLines: icaiPnl.lines.map((l) => ({ label: l.label, amountPaise: l.currentAmountPaise, isTotal: /TOT|PAT|NP/i.test(l.lineCode) })),
    dayBookVouchers: dayBookDetailed.items.map((v) => ({
      date: v.date,
      voucherType: v.voucherType,
      voucherNumber: v.voucherNumber,
      partyName: v.partyName,
      narration: v.narration || '',
      isCancelled: v.isCancelled,
      entries: v.entries,
    })),
    gstSummaryRows: [
      { section: 'GSTR-3B 3.1(a) Outward Taxable', taxablePaise: gstr3b.table31.outward_taxable.txval_paise, cgstPaise: gstr3b.table31.outward_taxable.camt_paise, sgstPaise: gstr3b.table31.outward_taxable.samt_paise, igstPaise: gstr3b.table31.outward_taxable.iamt_paise },
      { section: 'GSTR-3B 4(C) Net ITC Available', taxablePaise: gstr3b.table4.net_itc_paise.txval_paise, cgstPaise: gstr3b.table4.net_itc_paise.camt_paise, sgstPaise: gstr3b.table4.net_itc_paise.samt_paise, igstPaise: gstr3b.table4.net_itc_paise.iamt_paise },
    ],
    outstandingBills: bills.map((b) => ({ ...b, dueDate: b.dueDate ?? undefined })),
    auditLogs: editLogs.map((e) => ({ createdAt: e.created_at, entityType: e.entity_type, entityId: e.entity_id, action: e.action, userId: e.user_id, reason: e.reason || '' })),
  });

  const files: Array<{ name: string; data: string | Buffer }> = [
    {
      name: `00_CA_Audit_Workbook_${companyName.replace(/[^a-zA-Z0-9_-]+/g, '_')}.xlsx`,
      data: Buffer.from(caWorkbookBytes)
    },
    {
      name: '00_Auditor_Pack_Summary.txt',
      data: [
        `LEKHAPRO CA / AUDITOR VERIFICATION PACK`,
        `Company: ${companyName}`,
        `GSTIN: ${gstin}`,
        `Period: ${fromDate} to ${toDate}`,
        `Generated At: ${new Date().toISOString()}`,
        ``,
        `Trial Balance Balanced: ${tb.isBalanced ? 'YES' : 'NO'} (Closing Dr: ${fmtPaise(tb.totalClosingDrPaise)} / Cr: ${fmtPaise(tb.totalClosingCrPaise)})`,
        `T-Format Balance Sheet Balanced: ${bsT.isBalanced ? 'YES' : 'NO'}`,
        `ICAI Balance Sheet Balanced: ${icaiBs.isBalanced ? 'YES' : 'NO'}`,
        `Net Profit (T-Format): Rs ${fmtPaise(pnlT.netProfitPaise)}`,
        `Pending Bills Count: ${bills.length}`,
        `MCA Audit Edit Log SHA-256 Chain: ${editChain.isValid ? 'VALID & UNTAMPERED' : `TAMPERED (${editChain.reason || editChain.brokenId})`}`,
      ].join('\n')
    },
    {
      name: '01_Trial_Balance.csv',
      data: toCsv(
        ['Ledger Name', 'Group', 'Opening', 'Dr/Cr', 'Period Debit (Rs)', 'Period Credit (Rs)', 'Closing Dr (Rs)', 'Closing Cr (Rs)'],
        tb.items.map((i) => [
          i.ledgerName,
          i.groupName,
          fmtPaise(i.openingPaise),
          i.openingType,
          fmtPaise(i.debitPaise),
          fmtPaise(i.creditPaise),
          fmtPaise(i.closingDrPaise),
          fmtPaise(i.closingCrPaise)
        ])
      )
    },
    {
      name: '02_Balance_Sheet_T_Format.csv',
      data: toCsv(
        ['Side', 'Head', 'Amount (Rs)'],
        [
          ['Liability', 'Capital Account', fmtPaise(bsT.liabilities.capitalAccountPaise)],
          ['Liability', 'Net Profit / Surplus', fmtPaise(bsT.liabilities.netProfitPaise)],
          ['Liability', 'Loans Liability', fmtPaise(bsT.liabilities.loansLiabilityPaise)],
          ['Liability', 'Sundry Creditors', fmtPaise(bsT.liabilities.sundryCreditorsPaise)],
          ['Liability', 'Duties & Taxes', fmtPaise(bsT.liabilities.dutiesAndTaxesPaise)],
          ['Liability', 'Total Liabilities', fmtPaise(bsT.liabilities.totalLiabilitiesPaise)],
          ['Asset', 'Fixed Assets', fmtPaise(bsT.assets.fixedAssetsPaise)],
          ['Asset', 'Investments', fmtPaise(bsT.assets.investmentsPaise)],
          ['Asset', 'Closing Stock', fmtPaise(bsT.assets.closingStockPaise)],
          ['Asset', 'Sundry Debtors', fmtPaise(bsT.assets.sundryDebtorsPaise)],
          ['Asset', 'Bank Accounts', fmtPaise(bsT.assets.bankAccountsPaise)],
          ['Asset', 'Cash in Hand', fmtPaise(bsT.assets.cashInHandPaise)],
          ['Asset', 'Total Assets', fmtPaise(bsT.assets.totalAssetsPaise)]
        ]
      )
    },
    {
      name: '02b_Balance_Sheet_ICAI.csv',
      data: toCsv(
        ['Line Code', 'Particulars', 'Section', 'Current Period (Rs)', 'Previous Period (Rs)'],
        icaiBs.lines.map((l) => [l.lineCode, l.label, l.section, fmtPaise(l.currentAmountPaise), fmtPaise(l.previousAmountPaise)])
      )
    },
    {
      name: '03_Profit_And_Loss_T_Format.csv',
      data: toCsv(
        ['Particulars', 'Amount (Rs)'],
        [
          ['Sales Revenue', fmtPaise(pnlT.salesTotalPaise)],
          ['Direct Incomes', fmtPaise(pnlT.directIncomesPaise)],
          ['Closing Stock', fmtPaise(pnlT.closingStockPaise)],
          ['Opening Stock', fmtPaise(pnlT.openingStockPaise)],
          ['Purchases', fmtPaise(pnlT.purchasesTotalPaise)],
          ['Direct Expenses', fmtPaise(pnlT.directExpensesPaise)],
          ['Gross Profit', fmtPaise(pnlT.grossProfitPaise)],
          ['Indirect Incomes', fmtPaise(pnlT.indirectIncomesPaise)],
          ['Indirect Expenses', fmtPaise(pnlT.indirectExpensesPaise)],
          ['Net Profit', fmtPaise(pnlT.netProfitPaise)]
        ]
      )
    },
    {
      name: '03b_Profit_And_Loss_ICAI.csv',
      data: toCsv(
        ['Line Code', 'Particulars', 'Section', 'Current Period (Rs)', 'Previous Period (Rs)'],
        icaiPnl.lines.map((l) => [l.lineCode, l.label, l.section, fmtPaise(l.currentAmountPaise), fmtPaise(l.previousAmountPaise)])
      )
    },
    {
      name: '04_GSTR1_Summary.csv',
      data: toCsv(
        ['Section', 'Count / Line', 'Taxable (Rs)', 'IGST (Rs)', 'CGST (Rs)', 'SGST (Rs)'],
        [
          ['B2B Invoices', gstr1.b2b.length, fmtPaise(gstr1.b2b.reduce((s, r) => s + r.val_paise, 0)), '-', '-', '-'],
          ['B2CL Invoices', gstr1.b2cl.length, fmtPaise(gstr1.b2cl.reduce((s, r) => s + r.val_paise, 0)), '-', '-', '-'],
          ['B2CS Summary Rows', gstr1.b2cs.length, fmtPaise(gstr1.b2cs.reduce((s, r) => s + r.txval_paise, 0)), fmtPaise(gstr1.b2cs.reduce((s, r) => s + r.iamt_paise, 0)), fmtPaise(gstr1.b2cs.reduce((s, r) => s + r.camt_paise, 0)), fmtPaise(gstr1.b2cs.reduce((s, r) => s + r.samt_paise, 0))],
          ['Credit/Debit Notes (CDNR)', gstr1.cdnr.length, fmtPaise(gstr1.cdnr.reduce((s, r) => s + r.val_paise, 0)), '-', '-', '-'],
          ['HSN Summary Rows', gstr1.hsn.data.length, fmtPaise(gstr1.hsn.data.reduce((s, r) => s + r.txval_paise, 0)), fmtPaise(gstr1.hsn.data.reduce((s, r) => s + r.iamt_paise, 0)), fmtPaise(gstr1.hsn.data.reduce((s, r) => s + r.camt_paise, 0)), fmtPaise(gstr1.hsn.data.reduce((s, r) => s + r.samt_paise, 0))]
        ]
      )
    },
    {
      name: '05_GSTR3B_Summary.csv',
      data: toCsv(
        ['Table / Nature', 'Taxable (Rs)', 'IGST (Rs)', 'CGST (Rs)', 'SGST (Rs)'],
        [
          ['3.1(a) Outward Taxable', fmtPaise(gstr3b.table31.outward_taxable.txval_paise), fmtPaise(gstr3b.table31.outward_taxable.iamt_paise), fmtPaise(gstr3b.table31.outward_taxable.camt_paise), fmtPaise(gstr3b.table31.outward_taxable.samt_paise)],
          ['4(C) Net ITC Available', fmtPaise(gstr3b.table4.net_itc_paise.txval_paise), fmtPaise(gstr3b.table4.net_itc_paise.iamt_paise), fmtPaise(gstr3b.table4.net_itc_paise.camt_paise), fmtPaise(gstr3b.table4.net_itc_paise.samt_paise)],
          ['6 Tax Paid in Cash', '0.00', fmtPaise(gstr3b.setOff.paidInCash.iamt_paise), fmtPaise(gstr3b.setOff.paidInCash.camt_paise), fmtPaise(gstr3b.setOff.paidInCash.samt_paise)]
        ]
      )
    },
    {
      name: '06_Bills_Outstanding.csv',
      data: toCsv(
        ['Party Name', 'Group', 'Bill Ref', 'Bill Date', 'Due Date', 'Dr/Cr', 'Pending (Rs)', 'Overdue Days'],
        bills.map((b) => [b.partyName, b.groupName || '', b.refName, b.date, b.dueDate || '', b.type, fmtPaise(b.pendingPaise), b.overdueDays])
      )
    },
    {
      name: '07_MCA_Edit_Log_Verification.txt',
      data: [
        `MCA Companies Act Audit Trail Hash-Chain Report`,
        `Status: ${editChain.isValid ? 'VALID' : 'BROKEN'}`,
        `Total Audited Rows Exported: ${editLogs.length}`,
        editChain.brokenId ? `First Broken Entry ID: ${editChain.brokenId}` : 'No tampered entries detected.',
        editChain.reason ? `Reason: ${editChain.reason}` : ''
      ].filter(Boolean).join('\n')
    },
    {
      name: '07_Edit_Log_Register.csv',
      data: toCsv(
        ['Timestamp', 'Version', 'Entity Type', 'Entity ID', 'Action', 'User', 'Reason', 'Row Hash', 'Prev Hash'],
        editLogs.map((e) => [e.created_at, e.version_number, e.entity_type, e.entity_id, e.action, e.user_id, e.reason || '', e.row_hash, e.prev_hash || ''])
      )
    }
  ];

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const zipBuf = packZip(files);
  fs.writeFileSync(outputPath, zipBuf);

  return {
    filePath: outputPath,
    fileCount: files.length,
    sizeBytes: zipBuf.length,
    filesIncluded: files.map((f) => f.name),
    editLogValid: editChain.isValid,
    tbBalanced: tb.isBalanced
  };
}
