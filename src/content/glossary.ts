export interface GlossaryEntry {
  term: string;
  avoid: string;
  meaning: string;
  shortForm?: string;
}

/**
 * Plain-English accounting, GST, TDS, Income-Tax & Fixed-Asset glossary (F3).
 * Used by both `<Term>` inline hover explanations and Help Center -> Glossary.
 * Strictly < 300 lines.
 */
export const GLOSSARY_TERMS: GlossaryEntry[] = [
  { term: 'Company', avoid: 'Workspace, entity, organisation (in menus)', meaning: 'The set of books you are working in' },
  { term: 'Financial year', avoid: 'Fiscal, session', meaning: 'The April to March accounting period', shortForm: 'FY' },
  { term: 'Assessment year', avoid: 'Filing year', meaning: 'The year immediately following the financial year in which income is assessed', shortForm: 'AY' },
  { term: 'Ledger', avoid: 'Account head', meaning: 'One individual account in the books (such as Cash, Sales, or a party)' },
  { term: 'Group', avoid: 'Category (for accounts)', meaning: 'A parent classification of ledgers such as Sundry Debtors or Fixed Assets' },
  { term: 'Voucher', avoid: 'Entry, transaction (in Classic mode)', meaning: 'One balanced double-entry accounting transaction' },
  { term: 'Narration', avoid: 'Memo, remarks', meaning: 'A plain-English description explaining why a voucher was passed' },
  { term: 'Backup file', avoid: 'Archive, snapshot', meaning: 'A saved .lekhabak copy of your company database' },
  { term: 'Company Features', avoid: 'Modules (in menus)', meaning: 'Capabilities such as GST, Inventory, or Fixed Assets that you can turn on or off' },
  { term: 'Home', avoid: 'Dashboard', meaning: 'The starting screen showing balances, quick actions, and items needing attention' },
  { term: 'Change History', avoid: 'Audit log (in menus)', meaning: 'Tamper-evident record of who created, edited, or cancelled a voucher' },
  { term: 'Input tax credit', avoid: 'ITC', meaning: 'GST paid on eligible business purchases that reduces your outward GST liability', shortForm: 'ITC' },
  { term: 'Blocked credit', avoid: 'Sec 17(5) disallowance', meaning: 'GST on restricted items (such as catering or personal cars) that cannot be claimed as ITC and is added to expense or cost' },
  { term: 'Reverse charge', avoid: 'RCM', meaning: 'GST paid directly by the buyer to the government instead of the supplier', shortForm: 'RCM' },
  { term: 'HSN / SAC code', avoid: 'Tariff code', meaning: 'Standard numerical code classifying goods (HSN) or services (SAC) under GST', shortForm: 'HSN' },
  { term: 'GSTR-1', avoid: 'Sales return', meaning: 'Monthly or quarterly statement of outward sales invoices filed on the GST portal' },
  { term: 'GSTR-2B', avoid: 'Auto-drafted ITC', meaning: 'Monthly supplier-filed purchase credit statement downloaded from the GST portal for reconciliation' },
  { term: 'GSTR-3B', avoid: 'Summary return', meaning: 'Monthly summary GST return used to declare tax liability, claim net ITC, and pay tax' },
  { term: 'Taxable value', avoid: 'Assessable value', meaning: 'Net invoice value after trade discounts on which CGST, SGST, or IGST is calculated' },
  { term: 'Trade discount', avoid: 'Pre-tax discount', meaning: 'Discount agreed at the time of supply that reduces taxable value before GST' },
  { term: 'Cash discount', avoid: 'Post-supply discount', meaning: 'Settlement discount granted after supply that sits below tax and does not reduce GST automatically' },
  { term: 'Tax deducted at source', avoid: 'Withholding tax', meaning: 'Income tax deducted by the payer before paying a vendor or contractor and deposited via Challan 281', shortForm: 'TDS' },
  { term: 'Tax collected at source', avoid: 'Seller tax collection', meaning: 'Income tax collected by a seller from a buyer on specified goods', shortForm: 'TCS' },
  { term: 'Bill-by-bill tracking', avoid: 'Invoice matching', meaning: 'Tracking each sales or purchase invoice separately so overdue bills and receipts stay linked' },
  { term: 'Ageing', avoid: 'Overdue buckets', meaning: 'Grouping pending receivables or payables by how many days they have been unpaid (0-30, 31-60, 61-90, 90+)' },
  { term: 'Bank reconciliation', avoid: 'BRS', meaning: 'Matching your Bank Book entries with the actual bank statement to spot uncleared cheques', shortForm: 'BRS' },
  { term: 'Fixed assets', avoid: 'PPE', meaning: 'Long-term business assets such as machinery, computers, furniture, or buildings used to earn income' },
  { term: 'Capital goods', avoid: 'Capex items', meaning: 'Fixed assets purchased for business where you choose either GST ITC or capitalising GST for depreciation' },
  { term: 'Written down value', avoid: 'WDV', meaning: 'Asset value after subtracting prior years accumulated depreciation', shortForm: 'WDV' },
  { term: 'Straight line method', avoid: 'SLM', meaning: 'Books depreciation spreading cost minus residual value evenly across useful life years', shortForm: 'SLM' },
  { term: 'Accumulated depreciation', avoid: 'Depreciation reserve', meaning: 'Cumulative books depreciation credited separately so original asset cost stays visible on the Balance Sheet' },
  { term: 'Capital work in progress', avoid: 'CWIP', meaning: 'Cost of an asset still under construction or installation before it is put to use', shortForm: 'CWIP' },
  { term: 'Put-to-use date', avoid: 'Commissioning date', meaning: 'The date an asset is ready and used in business, which governs the 180-day half-rate tax rule and pro-rata books depreciation' },
  { term: 'Statutory Master', avoid: 'Tax config table', meaning: 'Central offline register of GST, TDS, Income-Tax, and depreciation rules updated via signed .lekhapack files' },
  { term: 'Demand, Collection and Balance', avoid: 'DCB', meaning: 'Fee or dues register showing amount billed, collected, and pending', shortForm: 'DCB' },
  { term: 'Practice Company', avoid: 'Sandbox', meaning: 'A separate sample company with known totals for safe learning and testing without touching real books' }
];

export const APPROVED_ABBREVIATIONS = new Set([
  'GST', 'GSTIN', 'TDS', 'TCS', 'PAN', 'HSN', 'SAC', 'PF', 'ESI', 'FY', 'AY', 'Dr', 'Cr', 'UPI', 'MSME', 'A/c', 'WDV', 'SLM', 'CWIP', 'ITC', 'RCM', 'BRS', 'DCB'
]);

const TERM_BY_KEY = new Map<string, GlossaryEntry>();
for (const entry of GLOSSARY_TERMS) {
  TERM_BY_KEY.set(entry.term.toLowerCase(), entry);
  if (entry.shortForm) TERM_BY_KEY.set(entry.shortForm.toLowerCase(), entry);
}

export function lookupGlossaryTerm(nameOrShort: string): GlossaryEntry | undefined {
  return TERM_BY_KEY.get(nameOrShort.trim().toLowerCase());
}
