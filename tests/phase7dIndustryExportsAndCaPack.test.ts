import { describe, it, expect } from 'vitest';
import { buildDayBookExportData } from '../src/shared/registerExportBuilders';
import { buildXlsxWorkbookBytes } from '../src/utils/xlsxWriter';
import { buildCaAuditWorkbookBytes } from '../electron/engine/backup/auditorWorkbookBuilder';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';

describe('Phase 7D: Industry-Grade Detailed Dr/Cr Excel & Multi-Sheet CA Audit Workbook', () => {
  it('expands Detailed Day Book Journal entries into stacked Dr/Cr numeric rows with wrapped dates & filter banner', () => {
    const journalVoucher: any = {
      id: 'v_jv_1',
      date: '2026-05-14',
      voucherType: 'Journal',
      voucherNumber: '1543',
      partyName: 'Depreciation & Amortisation',
      narration: 'Annual depreciation booked as per Books schedule for Plant & Machinery',
      totalAmountPaise: 1200000,
      isCancelled: false,
      entries: [
        { ledgerId: 'l_dep', ledgerName: 'Depreciation & Amortisation', type: 'Dr', amountPaise: 1200000 },
        { ledgerId: 'l_acc', ledgerName: 'Accumulated Depreciation', type: 'Cr', amountPaise: 1200000 },
      ],
    };

    const payload = buildDayBookExportData({
      filtered: [journalVoucher],
      cfg: { isDetailed: true, showNarration: true, showCancelled: false, sortOrder: 'date_asc' },
      appliedFilterSummary: 'Type: Journal | Mode: Detailed (Dr/Cr)',
    });

    expect(payload.headers).toEqual(['Date', 'Particulars (Dr / Cr Ledgers)', 'Vch Type', 'Vch No', 'Debit (₹)', 'Credit (₹)']);
    expect(payload.rowKinds).toEqual(['voucher_header', 'dr_cr_child', 'dr_cr_child', 'narration', 'total']);
    expect(payload.rows[1][4]).toBe('12000.00'); // Dr column numeric
    expect(payload.rows[1][5]).toBe('');         // Cr column blank
    expect(payload.rows[2][4]).toBe('');         // Dr column blank
    expect(payload.rows[2][5]).toBe('12000.00'); // Cr column numeric
    expect(payload.rows[4][4]).toBe('12000.00'); // Grand Total Dr === Cr
    expect(payload.rows[4][5]).toBe('12000.00');

    const bytes = buildXlsxWorkbookBytes(
      {
        headers: payload.headers,
        rows: payload.rows,
        metaLines: [[SAMPLE_IDENTITY.companyName], [`Applied Filters: ${payload.appliedFilterSummary}`], []],
      },
      'DayBook_Journal',
      payload.columnTypes,
      payload.rowKinds,
    );
    const xml = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    expect(xml).toContain('<t>14-May-2026</t>');
    expect(xml).toContain('<t>1543</t>');
    expect(xml).toContain('wrapText="1"');
    expect(xml).toContain('Applied Filters: Type: Journal');
    expect(xml).toContain('<autoFilter');
  });

  it('builds a colourful 8-sheet CA Audit Excel Workbook (.xlsx) with tab colours and balanced totals', () => {
    const bytes = buildCaAuditWorkbookBytes({
      companyName: SAMPLE_IDENTITY.companyName,
      gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
      fromDate: '2026-04-01',
      toDate: '2027-03-31',
      tbBalanced: true,
      editLogValid: true,
      trialBalance: {
        items: [
          {
            ledgerName: 'Cash-in-Hand',
            groupName: 'Cash-in-Hand',
            openingPaise: 5000000,
            openingType: 'Dr',
            debitPaise: 1000000,
            creditPaise: 0,
            closingDrPaise: 6000000,
            closingCrPaise: 0,
          },
        ],
        totalDebitPaise: 1000000,
        totalCreditPaise: 1000000,
        totalClosingDrPaise: 6000000,
        totalClosingCrPaise: 6000000,
      },
      icaiBsLines: [{ label: 'Fixed Assets', amountPaise: 30000000, isTotal: false }],
      icaiPnlLines: [{ label: 'Revenue from Operations', amountPaise: 50000000, isTotal: false }],
      dayBookVouchers: [
        {
          date: '2026-04-10',
          voucherType: 'Journal',
          voucherNumber: 'JV-01',
          partyName: 'Rent Expense',
          narration: 'Office rent accrual',
          entries: [
            { ledgerName: 'Office Rent', type: 'Dr', amountPaise: 2500000 },
            { ledgerName: 'Outstanding Expenses', type: 'Cr', amountPaise: 2500000 },
          ],
        },
      ],
      gstSummaryRows: [{ section: 'GSTR-1 B2B', taxablePaise: 3000000, cgstPaise: 270000, sgstPaise: 270000, igstPaise: 0 }],
      outstandingBills: [
        {
          partyName: SAMPLE_IDENTITY.customerA,
          refName: SAMPLE_IDENTITY.salesInvoiceNo,
          date: '2026-04-15',
          dueDate: '2026-05-15',
          overdueDays: 12,
          type: 'Dr',
          pendingPaise: 1540000,
        },
      ],
      auditLogs: [
        { createdAt: '2026-04-10T10:00:00Z', entityType: 'voucher', entityId: 'JV-01', action: 'CREATE', userId: 'Owner' },
      ],
    });

    const xml = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    for (const tab of [
      'Cover_Summary',
      'Trial_Balance',
      'Balance_Sheet',
      'Profit_and_Loss',
      'DayBook_Detailed',
      'GST_Summary',
      'Bills_Outstanding',
      'Audit_Edit_Log',
    ]) {
      expect(xml).toContain(`name="${tab}"`);
    }
    expect(xml).toContain('<tabColor rgb="FF1E3A5F"/>');
    expect(xml).toContain('xl/worksheets/sheet8.xml');
  });
});
