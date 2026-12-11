export type SpreadsheetImportKind = 'ledgers' | 'stock' | 'vouchers';
export type SpreadsheetSoftwarePreset = 'auto' | 'lekhapro' | 'zoho' | 'vyapar' | 'busy' | 'tally_excel';

export interface FieldSpec {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

export const SPREADSHEET_FIELDS: Record<SpreadsheetImportKind, FieldSpec[]> = {
  ledgers: [
    { key: 'name', label: 'Party / Ledger Name', required: true, aliases: ['name', 'party name', 'ledger name', 'customer name', 'vendor name', 'account name', 'display name', 'particulars'] },
    { key: 'parent', label: 'Account Group', aliases: ['group', 'parent', 'account group', 'under', 'type', 'category', 'party type'] },
    { key: 'openingBalance', label: 'Opening Balance (₹)', aliases: ['opening balance', 'opening', 'balance', 'op bal', 'opening amt', 'amount'] },
    { key: 'openingType', label: 'Dr / Cr', aliases: ['dr/cr', 'dr cr', 'drcr', 'balance type', 'type'] },
    { key: 'gstin', label: 'GSTIN', aliases: ['gstin', 'gst no', 'gst number', 'gstin/uin', 'uin'] },
    { key: 'state', label: 'State', aliases: ['state', 'place of supply', 'state name'] },
    { key: 'city', label: 'City / Location', aliases: ['city', 'location', 'town', 'place'] },
    { key: 'pincode', label: '6-Digit PIN Code', aliases: ['pincode', 'pin code', 'pin', 'postal code', 'zip'] },
    { key: 'address', label: 'Address', aliases: ['address', 'street', 'billing address'] },
    { key: 'phone', label: 'Phone / Mobile', aliases: ['phone', 'mobile', 'contact', 'phone no', 'mobile no'] },
    { key: 'email', label: 'Email', aliases: ['email', 'e-mail', 'email id'] },
    { key: 'pan', label: 'PAN', aliases: ['pan', 'pan no', 'it pan'] }
  ],
  stock: [
    { key: 'name', label: 'Item Name', required: true, aliases: ['item name', 'name', 'stock item', 'product name', 'product'] },
    { key: 'hsnCode', label: 'HSN / SAC', aliases: ['hsn', 'hsn code', 'sac', 'hsn/sac'] },
    { key: 'unitSymbol', label: 'Unit', aliases: ['unit', 'uom', 'base unit', 'units'] },
    { key: 'parentGroup', label: 'Stock Group / Category', aliases: ['group', 'category', 'stock group', 'item group'] },
    { key: 'gstRatePercent', label: 'GST %', aliases: ['gst', 'gst %', 'gst rate', 'tax %', 'tax rate'] },
    { key: 'openingQty', label: 'Opening Qty', aliases: ['opening qty', 'qty', 'quantity', 'opening stock', 'current stock'] },
    { key: 'openingRate', label: 'Rate (₹)', aliases: ['rate', 'opening rate', 'purchase price', 'cost price', 'selling price', 'price'] },
    { key: 'openingValue', label: 'Opening Value (₹)', aliases: ['opening value', 'value', 'stock value', 'amount'] }
  ],
  vouchers: [
    { key: 'date', label: 'Date', required: true, aliases: ['date', 'invoice date', 'bill date', 'voucher date'] },
    { key: 'voucherNumber', label: 'Invoice / Voucher No', required: true, aliases: ['voucher no', 'invoice no', 'bill no', 'number', 'ref no', 'invoice number'] },
    { key: 'voucherType', label: 'Voucher Type', aliases: ['voucher type', 'type', 'entry type', 'vch type'] },
    { key: 'partyName', label: 'Party / Customer / Supplier', required: true, aliases: ['party', 'party name', 'customer', 'supplier', 'vendor', 'ledger', 'particulars'] },
    { key: 'taxableAmount', label: 'Taxable Amount (₹)', aliases: ['taxable', 'taxable amount', 'subtotal', 'sub total', 'base amount'] },
    { key: 'cgstAmount', label: 'CGST (₹)', aliases: ['cgst', 'cgst amount'] },
    { key: 'sgstAmount', label: 'SGST (₹)', aliases: ['sgst', 'sgst amount'] },
    { key: 'igstAmount', label: 'IGST (₹)', aliases: ['igst', 'igst amount'] },
    { key: 'totalAmount', label: 'Grand Total (₹)', aliases: ['total', 'total amount', 'grand total', 'net amount', 'invoice amount', 'amount'] },
    { key: 'narration', label: 'Narration / Notes', aliases: ['narration', 'notes', 'remarks', 'description'] }
  ]
};

export function getSpreadsheetTemplateCsv(kind: SpreadsheetImportKind): string {
  if (kind === 'ledgers') {
    return [
      'Party Name,Account Group,Opening Balance,Dr/Cr,GSTIN,State,City,PIN Code,Address,Phone,Email',
      'Sunrise Enterprises,Sundry Debtors,25000.00,Dr,29ABCDE1234F1Z5,Karnataka,Bengaluru,560102,No 24 HSR Layout,9845012345,accounts@sunrise.in',
      'Metro Suppliers,Sundry Creditors,18500.00,Cr,27AABCU9603R1ZM,Maharashtra,Mumbai,400001,Plot 12 Fort Area,9820011223,billing@metrosupply.in'
    ].join('\n');
  }
  if (kind === 'stock') {
    return [
      'Item Name,HSN Code,Unit,Stock Group,GST %,Opening Qty,Rate,Opening Value',
      'USB-C Charger 20W,8504,PCS,Electronics,18,50,450.00,22500.00',
      'A4 Copy Paper 500 Sheets,4802,BOX,Stationery,12,20,240.00,4800.00'
    ].join('\n');
  }
  return [
    'Date,Invoice No,Voucher Type,Party Name,Taxable Amount,CGST,SGST,IGST,Grand Total,Narration',
    '2026-04-05,INV-001,Sales,Sunrise Enterprises,10000.00,900.00,900.00,0,11800.00,April Supply Invoice',
    '2026-04-08,PUR-014,Purchase,Metro Suppliers,5000.00,0,0,900.00,5900.00,Stock Replenishment'
  ].join('\n');
}
