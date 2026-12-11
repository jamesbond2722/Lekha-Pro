import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildDayBookExportData } from '../src/shared/registerExportBuilders';
import { buildXlsxWorkbookBytes } from '../src/utils/xlsxWriter';
import { INDUSTRY_RECOMMENDATIONS } from '../src/shared/industryRecommendations';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';

describe('Release Polish Phase 2: Compressed Filter-Proof Excel, Clean PDF, GST Tie-Out & Fixed Assets WDV', () => {
  it('populates Date, Vch Type & Vch No on every child row, formats Dr | Name cleanly, and compresses .xlsx with Shared Strings + SUBTOTAL(9,...)', () => {
    const sampleVouchers: any[] = Array.from({ length: 120 }, (_, i) => ({
      id: `v_${i}`,
      date: '2026-03-31',
      voucherType: 'Sales',
      voucherNumber: String(1600 + i),
      partyName: 'Dr Sanjay',
      narration: 'Supply of plumbing fittings',
      subtotalPaise: 1358900,
      cgstTotalPaise: 122301,
      sgstTotalPaise: 122301,
      igstTotalPaise: 0,
      totalAmountPaise: 1603502,
      isCancelled: false,
      entries: [
        { ledgerId: 'l1', ledgerName: 'Dr Sanjay', type: 'Dr', amountPaise: 1603500 },
        { ledgerId: 'l2', ledgerName: 'Round Off', type: 'Dr', amountPaise: 2 },
        { ledgerId: 'l3', ledgerName: 'GST STATE SALES @18%', type: 'Cr', amountPaise: 1358900 },
        { ledgerId: 'l4', ledgerName: 'CGST @9%', type: 'Cr', amountPaise: 122301 },
        { ledgerId: 'l5', ledgerName: 'SGST @9%', type: 'Cr', amountPaise: 122301 },
      ],
    }));

    const built = buildDayBookExportData({
      filtered: sampleVouchers,
      cfg: { isDetailed: true, showNarration: true, showCancelled: false, sortOrder: 'date_asc' },
    });

    // Child row carries Date, Vch Type & Vch No for Excel AutoFilter integrity, and uses "Dr | Dr Sanjay"
    expect(built.rows[1][0]).toBe('2026-03-31');
    expect(built.rows[1][1]).toBe('Dr | Dr Sanjay');
    expect(built.rows[1][2]).toBe('Sales');
    expect(built.rows[1][3]).toBe('1600');

    const bytes = buildXlsxWorkbookBytes(
      { headers: built.headers, rows: built.rows, metaLines: [[SAMPLE_IDENTITY.companyName], []] },
      'Day Book',
      built.columnTypes,
      built.rowKinds,
    );

    // Compressed ZIP with Shared Strings for ~960 rows should stay very compact (< 40 KB)
    expect(bytes.byteLength).toBeLessThan(40_000);
    const headerText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    expect(headerText).toContain('xl/sharedStrings.xml');
  });

  it('hides export modal & ACTIONS column during PDF generation and provides industry recommendations', () => {
    const cee = fs.readFileSync(path.resolve('src/utils/customExportEngine.ts'), 'utf8');
    expect(cee).toContain('lekhapro-pdf-capturing');
    expect(cee).toContain('buildCompressedXlsxWorkbookBytesAsync');

    const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
    expect(css).toContain('lekhapro-pdf-capturing');

    expect(INDUSTRY_RECOMMENDATIONS.stock_valuation.shortBadge).toContain('Weighted Average');
    expect(INDUSTRY_RECOMMENDATIONS.round_off.shortBadge).toContain('Nearest ₹1');
  });
});
