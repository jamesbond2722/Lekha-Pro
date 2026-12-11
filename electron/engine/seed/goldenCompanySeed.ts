/**
 * electron/engine/seed/goldenCompanySeed.ts
 * ---------------------------------------------------------------------------
 * Phase 1B Safety Net & Learning (D1 / F7):
 *   - Defines the deterministic "Golden & Practice Company" dataset with
 *     documented integer-paise and qty_milli invariants.
 *   - Uses strictly fictional demo identity from `src/shared/sampleIdentity.ts`.
 *   - Serves both automated regression testing (after every phase) and the
 *     interactive Practice Company for first-time users.
 * ---------------------------------------------------------------------------
 */

import { SAMPLE_IDENTITY } from '../../../src/shared/sampleIdentity';

export interface GoldenLedgerSeed {
  id: string;
  name: string;
  groupName: string;
  openingBalancePaise: number;
  openingType: 'Dr' | 'Cr';
  gstin?: string;
  stateCode?: string;
  itcNature?: 'eligible_inputs' | 'eligible_capital_goods' | 'ineligible_17_5';
}

export interface GoldenStockItemSeed {
  id: string;
  name: string;
  hsnCode: string;
  gstRatePercent: number;
  unit: string;
  openingQtyMilli: number;
  openingRatePaise: number;
  openingValuePaise: number;
}

export interface GoldenVoucherSeed {
  id: string;
  voucherType: 'Sales' | 'Purchase' | 'Receipt' | 'Payment' | 'Journal';
  voucherNumber: string;
  date: string;
  narration: string;
  lines: Array<{
    ledgerId: string;
    type: 'Dr' | 'Cr';
    amountPaise: number;
  }>;
}

export const GOLDEN_COMPANY_META = {
  id: 'golden-practice-co',
  name: `${SAMPLE_IDENTITY.companyName} (Practice)`,
  gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
  stateCode: SAMPLE_IDENTITY.stateCodeKarnataka,
  fyStart: '2026-04-01',
  fyEnd: '2027-03-31',
  isPracticeCompany: true,
} as const;

export const GOLDEN_LEDGERS: GoldenLedgerSeed[] = [
  { id: 'gl_capital', name: 'Owner Capital Account', groupName: 'Capital Account', openingBalancePaise: 100000000, openingType: 'Cr' },
  { id: 'gl_bank', name: 'State Bank Current A/c', groupName: 'Bank Accounts', openingBalancePaise: 65000000, openingType: 'Dr' },
  { id: 'gl_cash', name: 'Cash-in-Hand', groupName: 'Cash-in-Hand', openingBalancePaise: 5000000, openingType: 'Dr' },
  { id: 'gl_machinery', name: 'Plant & Machinery', groupName: 'Fixed Assets', openingBalancePaise: 30000000, openingType: 'Dr', itcNature: 'eligible_capital_goods' },
  { id: 'gl_cust_a', name: SAMPLE_IDENTITY.customerA, groupName: 'Sundry Debtors', openingBalancePaise: 0, openingType: 'Dr', gstin: SAMPLE_IDENTITY.companyGstinKarnataka, stateCode: '29' },
  { id: 'gl_supp_a', name: SAMPLE_IDENTITY.supplierA, groupName: 'Sundry Creditors', openingBalancePaise: 0, openingType: 'Cr', gstin: SAMPLE_IDENTITY.partyGstinMaharashtra, stateCode: '27' },
  { id: 'gl_sales_18', name: SAMPLE_IDENTITY.gstSalesLedgerName, groupName: 'Sales Accounts', openingBalancePaise: 0, openingType: 'Cr' },
  { id: 'gl_purchase_18', name: 'Interstate Purchase @18%', groupName: 'Purchase Accounts', openingBalancePaise: 0, openingType: 'Dr', itcNature: 'eligible_inputs' },
  { id: 'gl_catering', name: 'Staff Catering & Refreshments', groupName: 'Indirect Expenses', openingBalancePaise: 0, openingType: 'Dr', itcNature: 'ineligible_17_5' },
  { id: 'gl_out_cgst', name: 'Output CGST @9%', groupName: 'Duties & Taxes', openingBalancePaise: 0, openingType: 'Cr' },
  { id: 'gl_out_sgst', name: 'Output SGST @9%', groupName: 'Duties & Taxes', openingBalancePaise: 0, openingType: 'Cr' },
  { id: 'gl_in_igst', name: 'Input IGST @18%', groupName: 'Duties & Taxes', openingBalancePaise: 0, openingType: 'Dr' },
];

export const GOLDEN_STOCK_ITEMS: GoldenStockItemSeed[] = [
  {
    id: 'gs_widget_pro',
    name: 'Industrial Controller Unit',
    hsnCode: '85371000',
    gstRatePercent: 18,
    unit: 'Nos',
    openingQtyMilli: 10000, // 10.000 units
    openingRatePaise: 500000, // ₹5,000.00
    openingValuePaise: 5000000, // ₹50,000.00
  },
];

export const GOLDEN_VOUCHERS: GoldenVoucherSeed[] = [
  {
    id: 'gv_pur_1',
    voucherType: 'Purchase',
    voucherNumber: SAMPLE_IDENTITY.purchaseInvoiceNo,
    date: '2026-04-10',
    narration: 'Interstate purchase of 5 controller units from Sample Supplier A',
    lines: [
      { ledgerId: 'gl_purchase_18', type: 'Dr', amountPaise: 2500000 }, // ₹25,000.00
      { ledgerId: 'gl_in_igst', type: 'Dr', amountPaise: 450000 },      // ₹4,500.00
      { ledgerId: 'gl_supp_a', type: 'Cr', amountPaise: 2950000 },      // ₹29,500.00
    ],
  },
  {
    id: 'gv_sal_1',
    voucherType: 'Sales',
    voucherNumber: SAMPLE_IDENTITY.salesInvoiceNo,
    date: '2026-04-15',
    narration: 'Intra-state sale of 4 controller units to Sample Customer A',
    lines: [
      { ledgerId: 'gl_cust_a', type: 'Dr', amountPaise: 3540000 },      // ₹35,400.00
      { ledgerId: 'gl_sales_18', type: 'Cr', amountPaise: 3000000 },    // ₹30,000.00
      { ledgerId: 'gl_out_cgst', type: 'Cr', amountPaise: 270000 },     // ₹2,700.00
      { ledgerId: 'gl_out_sgst', type: 'Cr', amountPaise: 270000 },     // ₹2,700.00
    ],
  },
  {
    id: 'gv_rec_1',
    voucherType: 'Receipt',
    voucherNumber: 'RCT-0001',
    date: '2026-04-20',
    narration: 'Part receipt via NEFT from Sample Customer A',
    lines: [
      { ledgerId: 'gl_bank', type: 'Dr', amountPaise: 2000000 },        // ₹20,000.00
      { ledgerId: 'gl_cust_a', type: 'Cr', amountPaise: 2000000 },      // ₹20,000.00
    ],
  },
];

export const GOLDEN_EXPECTED_TOTALS = {
  openingTrialBalanceDrPaise: 100000000, // ₹10,00,000.00
  openingTrialBalanceCrPaise: 100000000, // ₹10,00,000.00
  closingBankBalanceDrPaise: 85000000,    // ₹8,50,000.00
  closingCustomerAReceivablePaise: 15400000, // ₹1,54,000.00
  closingSupplierAPayablePaise: 2950000,  // ₹29,500.00
  totalSalesNetPaise: 3000000,            // ₹30,000.00
  totalPurchasesNetPaise: 2500000,        // ₹25,000.00
  outputGstTotalPaise: 540000,            // ₹5,400.00
  inputItcAvailablePaise: 450000,         // ₹4,500.00
  netGstCashPayablePaise: 90000,          // ₹900.00
} as const;
