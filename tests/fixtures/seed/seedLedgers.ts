import { Ledger } from '../../../src/types';

export const DEFAULT_LEDGERS: Ledger[] = [
  // Cash & Bank
  {
    id: 'led_cash',
    companyId: 'comp_apex_demo',
    name: 'Cash',
    groupId: 'grp_cash_in_hand',
    groupName: 'Cash-in-Hand',
    openingBalancePaise: 8500000, // ₹85,000.00 Dr
    openingBalanceType: 'Dr',
    isBankOrCash: true
  },
  {
    id: 'led_hdfc_bank',
    companyId: 'comp_apex_demo',
    name: 'HDFC Bank Current A/c',
    groupId: 'grp_bank_accounts',
    groupName: 'Bank Accounts',
    openingBalancePaise: 45000000, // ₹4,50,000.00 Dr
    openingBalanceType: 'Dr',
    isBankOrCash: true
  },
  {
    id: 'led_sbi_bank',
    companyId: 'comp_apex_demo',
    name: 'State Bank of India A/c',
    groupId: 'grp_bank_accounts',
    groupName: 'Bank Accounts',
    openingBalancePaise: 17500000, // ₹1,75,000.00 Dr
    openingBalanceType: 'Dr',
    isBankOrCash: true
  },

  // Capital & Loans
  {
    id: 'led_capital_rajiv',
    companyId: 'comp_apex_demo',
    name: 'Capital Account - Rajiv Sharma',
    groupId: 'grp_capital',
    groupName: 'Capital Account',
    openingBalancePaise: 71000000, // ₹7,10,000.00 Cr
    openingBalanceType: 'Cr'
  },

  // GST Ledgers
  {
    id: 'led_cgst',
    companyId: 'comp_apex_demo',
    name: 'Central Tax (CGST)',
    alias: 'CGST',
    groupId: 'grp_duties_taxes',
    groupName: 'Duties & Taxes',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    isTaxLedger: true,
    taxRatePercent: 9
  },
  {
    id: 'led_sgst',
    companyId: 'comp_apex_demo',
    name: 'State Tax (SGST)',
    alias: 'SGST',
    groupId: 'grp_duties_taxes',
    groupName: 'Duties & Taxes',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    isTaxLedger: true,
    taxRatePercent: 9
  },
  {
    id: 'led_igst',
    companyId: 'comp_apex_demo',
    name: 'Integrated Tax (IGST)',
    alias: 'IGST',
    groupId: 'grp_duties_taxes',
    groupName: 'Duties & Taxes',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    isTaxLedger: true,
    taxRatePercent: 18
  },

  // Sales & Purchase
  {
    id: 'led_sales_local',
    companyId: 'comp_apex_demo',
    name: 'Sales Accounts - Local @ 18%',
    groupId: 'grp_sales_accounts',
    groupName: 'Sales Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr'
  },
  {
    id: 'led_sales_interstate',
    companyId: 'comp_apex_demo',
    name: 'Sales Accounts - Interstate @ 18%',
    groupId: 'grp_sales_accounts',
    groupName: 'Sales Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr'
  },
  {
    id: 'led_purchase_local',
    companyId: 'comp_apex_demo',
    name: 'Purchase Accounts - Local @ 18%',
    groupId: 'grp_purchase_accounts',
    groupName: 'Purchase Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },
  {
    id: 'led_purchase_interstate',
    companyId: 'comp_apex_demo',
    name: 'Purchase Accounts - Interstate @ 18%',
    groupId: 'grp_purchase_accounts',
    groupName: 'Purchase Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },

  // Expenses
  {
    id: 'led_office_rent',
    companyId: 'comp_apex_demo',
    name: 'Office Rent & Maintenance',
    groupId: 'grp_indirect_expenses',
    groupName: 'Indirect Expenses',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },
  {
    id: 'led_staff_salaries',
    companyId: 'comp_apex_demo',
    name: 'Staff Salaries & Benefits',
    groupId: 'grp_indirect_expenses',
    groupName: 'Indirect Expenses',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },
  {
    id: 'led_electricity',
    companyId: 'comp_apex_demo',
    name: 'Electricity & Internet Expenses',
    groupId: 'grp_indirect_expenses',
    groupName: 'Indirect Expenses',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },

  // Debtors (Customers)
  {
    id: 'led_debtor_sunrise',
    companyId: 'comp_apex_demo',
    name: 'Sunrise Electronics & Retail',
    groupId: 'grp_sundry_debtors',
    groupName: 'Sundry Debtors',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    gstin: '27AAACS8901D1Z1',
    state: 'Maharashtra',
    stateCode: '27',
    address: 'Shop 14, Galaxy Mall, Station Road, Thane (W), Maharashtra - 400601',
    phone: '+91 98334 55667',
    email: 'billing@sunriseelectronics.com'
  },
  {
    id: 'led_debtor_bangalore',
    companyId: 'comp_apex_demo',
    name: 'Bangalore Smart Systems Ltd',
    groupId: 'grp_sundry_debtors',
    groupName: 'Sundry Debtors',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    gstin: '29AAECB4512J1Z3',
    state: 'Karnataka',
    stateCode: '29',
    address: 'Block B, Electronic City Phase 1, Bangalore, Karnataka - 560100',
    phone: '+91 80 4112 9988',
    email: 'purchase@bangaloresmart.com'
  },

  // Creditors (Suppliers)
  {
    id: 'led_creditor_bharat',
    companyId: 'comp_apex_demo',
    name: 'Bharat Computer Distributing Co',
    groupId: 'grp_sundry_creditors',
    groupName: 'Sundry Creditors',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr',
    gstin: '27AABCB9988G1ZQ',
    state: 'Maharashtra',
    stateCode: '27',
    address: 'Lamington Road, Grant Road East, Mumbai, Maharashtra - 400007',
    phone: '+91 22 2387 1122',
    email: 'orders@bharatdistributors.in'
  },
  {
    id: 'led_creditor_dell_logistics',
    companyId: 'comp_apex_demo',
    name: 'Dell Global Logistics India',
    groupId: 'grp_sundry_creditors',
    groupName: 'Sundry Creditors',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr',
    gstin: '29AAACD3344K1ZR',
    state: 'Karnataka',
    stateCode: '29',
    address: 'Divyasree Greens, Koramangala Ring Road, Bangalore - 560071',
    phone: '+91 80 2500 0000',
    email: 'commercial@dell.co.in'
  }
];
