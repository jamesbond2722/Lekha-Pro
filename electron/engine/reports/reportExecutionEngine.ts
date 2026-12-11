import type { SqliteDatabase } from '../types';
import { ReportDef, ReportFilterParams, ReportResult, ReportRow } from './reportDefTypes';
import { getReportDefinition } from './reportDefRegistry';
import { generateDayBookReport } from './dayBookReport';
import { generateTrialBalanceReport } from './trialBalanceReport';
import { generateProfitAndLossReport } from './pnlReport';
import { generateBalanceSheetReport } from './balanceSheetReport';
import { generateStockSummaryReport } from './stockSummaryReport';
import { generateGstSummaryReport } from './gstSummaryReport';
import {
  generateLedgerStatementData,
  generateCashBookData,
  generateBankBookData,
  generateAgeingData
} from './specializedGenerators';
import { getBillsOutstandingReport } from '../vouchers/billTrackingEngine';
import { getCostCentreSummary } from '../vouchers/costCentreEngine';
import { executePeriodBucketsReport } from './periodBucketsEngine';
import { generatePartyItemAnalysis } from './partyItemAnalysisEngine';
import { generateStockMovementAnalysis, generateTransferAnalysis } from './stockMovementAnalysisEngine';

export function executeReport(
  db: SqliteDatabase,
  reportId: string,
  params: ReportFilterParams = {}
): ReportResult {
  const def = getReportDefinition(reportId);
  if (!def) {
    throw new Error(`Report definition not found for id: "${reportId}"`);
  }

  let rows: ReportRow[] = [];
  let raw: any = null;

  switch (def.source) {
    case 'day_book': {
      const rep = generateDayBookReport(db, {
        fromDate: params.fromDate,
        toDate: params.toDate,
        voucherType: params.voucherType
      });
      raw = rep;
      rows = rep.items.map(item => ({
        id: item.id,
        date: item.date,
        voucherNumber: item.voucherNumber,
        voucherType: item.voucherType,
        partyName: item.partyName,
        narration: item.narration,
        debitPaise: item.debitPaise,
        creditPaise: item.creditPaise,
        isCancelled: item.isCancelled,
        _drilldownParams: { voucherId: item.id }
      }));
      break;
    }

    case 'trial_balance': {
      const rep = generateTrialBalanceReport(db, {
        fromDate: params.fromDate,
        toDate: params.toDate || params.upToDate
      });
      raw = rep;
      rows = rep.items.map(item => ({
        id: item.ledgerId,
        ledgerId: item.ledgerId,
        ledgerName: item.ledgerName,
        groupName: item.groupName,
        openingPaise: item.openingPaise,
        openingType: item.openingType,
        debitPaise: item.debitPaise,
        creditPaise: item.creditPaise,
        closingDrPaise: item.closingDrPaise,
        closingCrPaise: item.closingCrPaise,
        _drilldownParams: { ledgerId: item.ledgerId, ledgerName: item.ledgerName }
      }));
      break;
    }

    case 'profit_and_loss': {
      const rep = generateProfitAndLossReport(db, {
        fromDate: params.fromDate,
        toDate: params.toDate
      });
      raw = rep;
      rows = [
        ...rep.salesItems.map(i => ({ section: 'Sales / Direct Incomes', particulars: i.name, amountPaise: i.amountPaise })),
        ...rep.purchaseItems.map(i => ({ section: 'Purchases / Direct Expenses', particulars: i.name, amountPaise: i.amountPaise })),
        ...rep.indirectIncomeItems.map(i => ({ section: 'Indirect Incomes', particulars: i.name, amountPaise: i.amountPaise })),
        ...rep.indirectExpenseItems.map(i => ({ section: 'Indirect Expenses', particulars: i.name, amountPaise: i.amountPaise }))
      ];
      break;
    }

    case 'balance_sheet': {
      const rep = generateBalanceSheetReport(db, {
        fromDate: params.fromDate,
        toDate: params.toDate || params.asOnDate
      });
      raw = rep;
      rows = [
        ...rep.liabilities.capitalItems.map(i => ({ side: 'Liabilities', groupName: i.name, amountPaise: i.amountPaise })),
        { side: 'Liabilities', groupName: 'Net Profit / (Loss)', amountPaise: rep.liabilities.netProfitPaise },
        { side: 'Liabilities', groupName: 'Loans (Liability)', amountPaise: rep.liabilities.loansLiabilityPaise },
        { side: 'Liabilities', groupName: 'Current Liabilities', amountPaise: rep.liabilities.sundryCreditorsPaise + rep.liabilities.dutiesAndTaxesPaise },
        { side: 'Assets', groupName: 'Fixed Assets', amountPaise: rep.assets.fixedAssetsPaise },
        { side: 'Assets', groupName: 'Current Assets (Stock)', amountPaise: rep.assets.closingStockPaise },
        { side: 'Assets', groupName: 'Sundry Debtors', amountPaise: rep.assets.sundryDebtorsPaise },
        { side: 'Assets', groupName: 'Bank Accounts', amountPaise: rep.assets.bankAccountsPaise },
        { side: 'Assets', groupName: 'Cash-in-hand', amountPaise: rep.assets.cashInHandPaise }
      ];
      break;
    }

    case 'stock_summary': {
      const rep = generateStockSummaryReport(db, {
        fromDate: params.fromDate,
        toDate: params.toDate || params.upToDate,
        godownId: params.godownId
      });
      raw = rep;
      rows = rep.map((item) => ({
        id: item.id,
        name: item.name,
        hsnCode: item.hsnCode,
        unitSymbol: item.unitSymbol,
        openingQtyMilli: item.openingQtyMilli,
        openingValuePaise: item.openingValuePaise,
        inwardQtyMilli: item.inwardQtyMilli,
        inwardValuePaise: item.inwardValuePaise,
        outwardQtyMilli: item.outwardQtyMilli,
        outwardValuePaise: item.outwardValuePaise,
        closingQtyMilli: item.closingQtyMilli,
        closingValuePaise: item.closingValuePaise,
        _drilldownParams: { itemId: item.id, itemName: item.name }
      }));
      break;
    }

    case 'gst_summary': {
      const rep = generateGstSummaryReport(db, {
        fromDate: params.fromDate,
        toDate: params.toDate
      });
      raw = rep;
      rows = [
        {
          section: 'Outward Supplies (Sales)',
          invoiceCount: rep.outwardInvoiceCount,
          taxablePaise: rep.outwardTaxablePaise,
          cgstPaise: rep.outwardCgstPaise,
          sgstPaise: rep.outwardSgstPaise,
          igstPaise: rep.outwardIgstPaise,
          totalTaxPaise: rep.outwardTotalTaxPaise
        },
        {
          section: 'Inward Supplies (Purchases / ITC)',
          invoiceCount: rep.inwardInvoiceCount,
          taxablePaise: rep.inwardTaxablePaise,
          cgstPaise: rep.inwardCgstPaise,
          sgstPaise: rep.inwardSgstPaise,
          igstPaise: rep.inwardIgstPaise,
          totalTaxPaise: rep.inwardTotalTaxPaise
        }
      ];
      break;
    }

    case 'cash_book': {
      const data = generateCashBookData(db, params);
      raw = data;
      rows = data.rows;
      break;
    }

    case 'bank_book': {
      const data = generateBankBookData(db, params);
      raw = data;
      rows = data.rows;
      break;
    }

    case 'ledger_statement': {
      const data = generateLedgerStatementData(db, params);
      raw = data;
      rows = data.rows;
      break;
    }

    case 'receivables_ageing': {
      const data = generateAgeingData(db, 'receivables', params.asOnDate || params.toDate);
      raw = data;
      rows = data;
      break;
    }

    case 'payables_ageing': {
      const data = generateAgeingData(db, 'payables', params.asOnDate || params.toDate);
      raw = data;
      rows = data;
      break;
    }

    case 'bills_outstanding': {
      const data = getBillsOutstandingReport(db, {
        type: (params.type as any) || 'all',
        asOnDate: params.asOnDate || params.toDate
      });
      raw = data;
      rows = data;
      break;
    }

    case 'cost_centre_summary': {
      const data = getCostCentreSummary(db, {
        categoryId: params.categoryId,
        fromDate: params.fromDate,
        toDate: params.toDate
      });
      raw = data;
      rows = data;
      break;
    }

    case 'period_buckets': {
      const out = executePeriodBucketsReport(db, params);
      raw = out.raw;
      rows = out.rows;
      break;
    }
    case 'party_item_analysis': {
      const res = generatePartyItemAnalysis(db, {
        scope: params.scope === 'group' ? 'group' : 'ledger',
        targetId: params.targetId ? String(params.targetId) : undefined,
        fromDate: params.fromDate, toDate: params.toDate,
        voucherType: params.voucherType ? String(params.voucherType) : undefined,
        useAlternateUnit: Boolean(params.useAlternateUnit)
      });
      raw = res;
      rows = res.rows.map((r) => ({ id: r.itemId, ...r }));
      break;
    }
    case 'stock_movement_analysis': {
      if (params.mode === 'transfer') {
        const res = generateTransferAnalysis(db, { fromDate: params.fromDate, toDate: params.toDate, godownId: params.godownId ? String(params.godownId) : undefined, itemId: params.itemId ? String(params.itemId) : undefined });
        raw = res;
        rows = res.rows.map((r, idx) => ({ id: `${r.voucherId}_${idx}`, ...r }));
      } else {
        const res = generateStockMovementAnalysis(db, { groupBy: (params.groupBy as any) || 'group', fromDate: params.fromDate, toDate: params.toDate, godownId: params.godownId ? String(params.godownId) : undefined, stockGroupId: params.stockGroupId ? String(params.stockGroupId) : undefined, categoryId: params.categoryId ? String(params.categoryId) : undefined, itemId: params.itemId ? String(params.itemId) : undefined, voucherType: params.voucherType ? String(params.voucherType) : undefined, useAlternateUnit: Boolean(params.useAlternateUnit) });
        raw = res;
        rows = res.rows.map((r) => ({ ...r }));
      }
      break;
    }

    default:
      throw new Error(`Unsupported report source: "${def.source}"`);
  }

  // Calculate totals for columns marked with total: true
  const totals: Record<string, number> = {};
  for (const col of def.columns) {
    if (col.total) {
      totals[col.key] = rows.reduce((acc, row) => {
        const val = Number(row[col.key]);
        return acc + (isNaN(val) ? 0 : val);
      }, 0);
    }
  }

  return {
    def,
    rows,
    totals,
    metadata: {
      reportId: def.id,
      title: def.title,
      generatedAt: new Date().toISOString(),
      recordCount: rows.length,
      period: { fromDate: params.fromDate, toDate: params.toDate },
      raw
    }
  };
}
