import { Voucher } from '../../../src/types';

export const DEFAULT_VOUCHERS: Voucher[] = [
  // 1. F8 Sales: Tax Invoice to Sunrise Electronics (Intra-State: CGST 9% + SGST 9%)
  {
    id: 'vch_sale_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'INV/24-25/001',
    voucherType: 'Sales',
    date: '2024-11-05',
    referenceNo: 'PO-SUN-108',
    referenceDate: '2024-11-04',
    partyLedgerId: 'led_debtor_sunrise',
    partyName: 'Sunrise Electronics & Retail',
    partyGstin: '27AAACS8901D1Z1',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    narration: 'Being goods sold on credit vide Tax Invoice #001 to Sunrise Electronics',
    stockEntries: [
      {
        id: 'se_1',
        itemId: 'item_monitor_dell',
        itemName: 'Dell UltraSharp 24" IPS Monitor',
        hsnCode: '8471',
        qty: 5,
        unitSymbol: 'Pcs',
        ratePaise: 1549900,
        amountPaise: 7749500,
        gstRatePercent: 18,
        cgstPaise: 697455,
        sgstPaise: 697455,
        igstPaise: 0,
        totalPaise: 9144410,
        weightKg: 24.5
      },
      {
        id: 'se_2',
        itemId: 'item_mouse_logitech',
        itemName: 'Logitech MX Master 3S Wireless Mouse',
        hsnCode: '8471',
        qty: 10,
        unitSymbol: 'Pcs',
        ratePaise: 649900,
        amountPaise: 6499000,
        gstRatePercent: 18,
        cgstPaise: 584910,
        sgstPaise: 584910,
        igstPaise: 0,
        totalPaise: 7668820,
        weightKg: 3.2
      }
    ],
    subtotalPaise: 14248500,
    cgstTotalPaise: 1282365,
    sgstTotalPaise: 1282365,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 16813230,
    entries: [
      { id: 've_1', ledgerId: 'led_debtor_sunrise', ledgerName: 'Sunrise Electronics & Retail', type: 'Dr', amountPaise: 16813230, narration: 'Invoice total debit' },
      { id: 've_2', ledgerId: 'led_sales_local', ledgerName: 'Sales Accounts - Local @ 18%', type: 'Cr', amountPaise: 14248500, narration: 'Taxable supply value' },
      { id: 've_3', ledgerId: 'led_cgst', ledgerName: 'Central Tax (CGST)', type: 'Cr', amountPaise: 1282365, narration: 'CGST 9% liability' },
      { id: 've_4', ledgerId: 'led_sgst', ledgerName: 'State Tax (SGST)', type: 'Cr', amountPaise: 1282365, narration: 'SGST 9% liability' }
    ],
    createdAt: '2024-11-05T10:30:00.000Z',
    updatedAt: '2024-11-05T10:30:00.000Z'
  },

  // 2. F8 Sales: Tax Invoice to Bangalore Smart Systems (Inter-State: IGST 18%)
  {
    id: 'vch_sale_002',
    companyId: 'comp_apex_demo',
    voucherNumber: 'INV/24-25/002',
    voucherType: 'Sales',
    date: '2024-11-08',
    referenceNo: 'BSS-REQ-402',
    referenceDate: '2024-11-07',
    partyLedgerId: 'led_debtor_bangalore',
    partyName: 'Bangalore Smart Systems Ltd',
    partyGstin: '29AAECB4512J1Z3',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: true,
    narration: 'Interstate export of NVMe storage drives to Bangalore branch',
    stockEntries: [
      {
        id: 'se_3',
        itemId: 'item_ssd_kingston',
        itemName: 'Kingston 1TB NVMe PCIe 4.0 SSD',
        hsnCode: '8473',
        qty: 15,
        unitSymbol: 'Pcs',
        ratePaise: 579900,
        amountPaise: 8698500,
        gstRatePercent: 18,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 1565730,
        totalPaise: 10264230,
        weightKg: 1.5
      }
    ],
    subtotalPaise: 8698500,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 1565730,
    roundOffPaise: 0,
    totalAmountPaise: 10264230,
    entries: [
      { id: 've_5', ledgerId: 'led_debtor_bangalore', ledgerName: 'Bangalore Smart Systems Ltd', type: 'Dr', amountPaise: 10264230 },
      { id: 've_6', ledgerId: 'led_sales_interstate', ledgerName: 'Sales Accounts - Interstate @ 18%', type: 'Cr', amountPaise: 8698500 },
      { id: 've_7', ledgerId: 'led_igst', ledgerName: 'Integrated Tax (IGST)', type: 'Cr', amountPaise: 1565730 }
    ],
    createdAt: '2024-11-08T14:15:00.000Z',
    updatedAt: '2024-11-08T14:15:00.000Z'
  },

  // 3. F9 Purchase: Inward supply from Bharat Computer Distributing
  {
    id: 'vch_pur_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'PUR/24-25/001',
    voucherType: 'Purchase',
    date: '2024-11-10',
    referenceNo: 'BILL-BCD-9921',
    referenceDate: '2024-11-09',
    partyLedgerId: 'led_creditor_bharat',
    partyName: 'Bharat Computer Distributing Co',
    partyGstin: '27AABCB9988G1ZQ',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    narration: 'Stock replenishment for Dell Monitors from authorized Mumbai distributor',
    stockEntries: [
      {
        id: 'se_4',
        itemId: 'item_monitor_dell',
        itemName: 'Dell UltraSharp 24" IPS Monitor',
        hsnCode: '8471',
        qty: 10,
        unitSymbol: 'Pcs',
        ratePaise: 1200000,
        amountPaise: 12000000,
        gstRatePercent: 18,
        cgstPaise: 1080000,
        sgstPaise: 1080000,
        igstPaise: 0,
        totalPaise: 14160000
      }
    ],
    subtotalPaise: 12000000,
    cgstTotalPaise: 1080000,
    sgstTotalPaise: 1080000,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 14160000,
    entries: [
      { id: 've_8', ledgerId: 'led_purchase_local', ledgerName: 'Purchase Accounts - Local @ 18%', type: 'Dr', amountPaise: 12000000 },
      { id: 've_9', ledgerId: 'led_cgst', ledgerName: 'Central Tax (CGST)', type: 'Dr', amountPaise: 1080000, narration: 'Input tax credit CGST' },
      { id: 've_10', ledgerId: 'led_sgst', ledgerName: 'State Tax (SGST)', type: 'Dr', amountPaise: 1080000, narration: 'Input tax credit SGST' },
      { id: 've_11', ledgerId: 'led_creditor_bharat', ledgerName: 'Bharat Computer Distributing Co', type: 'Cr', amountPaise: 14160000 }
    ],
    createdAt: '2024-11-10T11:00:00.000Z',
    updatedAt: '2024-11-10T11:00:00.000Z'
  },

  // 4. F6 Receipt: Payment received from Sunrise Electronics via NEFT into HDFC Bank
  {
    id: 'vch_rec_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'REC/24-25/001',
    voucherType: 'Receipt',
    date: '2024-11-12',
    referenceNo: 'NEFT-AXIS-919293',
    partyLedgerId: 'led_debtor_sunrise',
    partyName: 'Sunrise Electronics & Retail',
    isInterState: false,
    narration: 'Received part payment towards INV/24-25/001 via HDFC NEFT credit',
    subtotalPaise: 10000000,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 10000000,
    entries: [
      { id: 've_12', ledgerId: 'led_hdfc_bank', ledgerName: 'HDFC Bank Current A/c', type: 'Dr', amountPaise: 10000000 },
      { id: 've_13', ledgerId: 'led_debtor_sunrise', ledgerName: 'Sunrise Electronics & Retail', type: 'Cr', amountPaise: 10000000 }
    ],
    createdAt: '2024-11-12T16:20:00.000Z',
    updatedAt: '2024-11-12T16:20:00.000Z'
  },

  // 5. F5 Payment: Paid Office Rent via HDFC Bank
  {
    id: 'vch_pay_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'PAY/24-25/001',
    voucherType: 'Payment',
    date: '2024-11-14',
    referenceNo: 'CHQ-882104',
    isInterState: false,
    narration: 'Paid Office Rent for November 2024 via HDFC Bank Cheque #882104',
    subtotalPaise: 3500000,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 3500000,
    entries: [
      { id: 've_14', ledgerId: 'led_office_rent', ledgerName: 'Office Rent & Maintenance', type: 'Dr', amountPaise: 3500000 },
      { id: 've_15', ledgerId: 'led_hdfc_bank', ledgerName: 'HDFC Bank Current A/c', type: 'Cr', amountPaise: 3500000 }
    ],
    createdAt: '2024-11-14T11:45:00.000Z',
    updatedAt: '2024-11-14T11:45:00.000Z'
  },

  // 6. F4 Contra: Cash withdrawal from SBI to Cash-in-Hand
  {
    id: 'vch_cnt_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'CNT/24-25/001',
    voucherType: 'Contra',
    date: '2024-11-15',
    referenceNo: 'SELF-ATM-4412',
    isInterState: false,
    narration: 'Cash withdrawn from SBI ATM for office petty cash float',
    subtotalPaise: 2500000,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 2500000,
    entries: [
      { id: 've_16', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 2500000 },
      { id: 've_17', ledgerId: 'led_sbi_bank', ledgerName: 'State Bank of India A/c', type: 'Cr', amountPaise: 2500000 }
    ],
    createdAt: '2024-11-15T15:10:00.000Z',
    updatedAt: '2024-11-15T15:10:00.000Z'
  }
];
