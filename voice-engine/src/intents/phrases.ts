export type IntentName =
  | 'QUERY_BALANCE' | 'QUERY_OUTSTANDING' | 'QUERY_CASH_BALANCE' | 'QUERY_BANK_BALANCE'
  | 'QUERY_SALES' | 'QUERY_PURCHASES' | 'QUERY_TOP_DEBTORS' | 'QUERY_TOP_CREDITORS'
  | 'QUERY_STOCK' | 'QUERY_GST_PAYABLE'
  | 'DRAFT_RECEIPT' | 'DRAFT_PAYMENT'
  | 'CANCEL' | 'CONFIRM_WORDS' | 'CORRECTION'
  | 'UNKNOWN';

export interface PhrasePattern {
  intent: IntentName;
  tokens: string[];
  requiredGroups: string[];
  optionalGroups: string[];
  language: 'en' | 'hi' | 'kn';
}

export const PATTERNS: PhrasePattern[] = [
  // --- English questions
  { intent: 'QUERY_BALANCE', tokens: ['balance', 'how much', 'owe', 'owes', 'due', 'batao'],
    requiredGroups: ['party'], optionalGroups: [], language: 'en' },
  { intent: 'QUERY_OUTSTANDING', tokens: ['outstanding', 'pending'], requiredGroups: [], optionalGroups: ['party'], language: 'en' },
  { intent: 'QUERY_CASH_BALANCE', tokens: ['cash', 'balance'], requiredGroups: [], optionalGroups: [], language: 'en' },
  { intent: 'QUERY_BANK_BALANCE', tokens: ['bank', 'balance'], requiredGroups: [], optionalGroups: ['party'], language: 'en' },
  { intent: 'QUERY_SALES', tokens: ['sales', 'sale', 'sold', 'bikri'], requiredGroups: [], optionalGroups: ['period'], language: 'en' },
  { intent: 'QUERY_PURCHASES', tokens: ['purchase', 'purchases', 'bought', 'kharidi'], requiredGroups: [], optionalGroups: ['period'], language: 'en' },
  { intent: 'QUERY_TOP_DEBTORS', tokens: ['debtors', 'top debtors', 'customers owing', 'who owes'], requiredGroups: [], optionalGroups: ['count'], language: 'en' },
  { intent: 'QUERY_TOP_CREDITORS', tokens: ['creditors', 'top creditors', 'suppliers due'], requiredGroups: [], optionalGroups: ['count'], language: 'en' },
  { intent: 'QUERY_STOCK', tokens: ['stock', 'quantity', 'qty', 'available', 'closing stock'], requiredGroups: ['item'], optionalGroups: [], language: 'en' },
  { intent: 'QUERY_GST_PAYABLE', tokens: ['gst payable', 'gst liability', 'tax payable', 'gst due'], requiredGroups: [], optionalGroups: ['period'], language: 'en' },

  // --- English drafts
  { intent: 'DRAFT_RECEIPT', tokens: ['received', 'got', 'receipt', 'receipt from'], requiredGroups: ['party', 'amount'], optionalGroups: ['mode', 'date', 'narration'], language: 'en' },
  { intent: 'DRAFT_PAYMENT', tokens: ['paid', 'payment', 'payment to'], requiredGroups: ['party', 'amount'], optionalGroups: ['mode', 'date', 'narration'], language: 'en' },

  // --- English control
  { intent: 'CANCEL', tokens: ['cancel', 'stop'], requiredGroups: [], optionalGroups: [], language: 'en' },
  { intent: 'CONFIRM_WORDS', tokens: ['yes', 'confirm', 'ok', 'okay'], requiredGroups: [], optionalGroups: [], language: 'en' },
  { intent: 'CORRECTION', tokens: ['change', 'correct', 'no wait', 'actually'], requiredGroups: [], optionalGroups: [], language: 'en' },

  // --- Hindi / Hinglish
  { intent: 'QUERY_BALANCE', tokens: ['kitna', 'baki', 'baaki', 'hisaab', 'balance batao'], requiredGroups: ['party'], optionalGroups: [], language: 'hi' },
  { intent: 'QUERY_OUTSTANDING', tokens: ['baki', 'baaki'], requiredGroups: [], optionalGroups: ['party'], language: 'hi' },
  { intent: 'QUERY_CASH_BALANCE', tokens: ['cash', 'nagad', 'naqad'], requiredGroups: [], optionalGroups: [], language: 'hi' },
  { intent: 'QUERY_BANK_BALANCE', tokens: ['bank', 'khate'], requiredGroups: [], optionalGroups: ['party'], language: 'hi' },
  { intent: 'DRAFT_RECEIPT', tokens: ['mila', 'mile', 'mili', 'aaya', 'aaye', 'liya', 'liye'], requiredGroups: ['party', 'amount'], optionalGroups: ['mode', 'date', 'narration'], language: 'hi' },
  { intent: 'DRAFT_PAYMENT', tokens: ['diya', 'diye', 'di', 'bhara', 'bhare'], requiredGroups: ['party', 'amount'], optionalGroups: ['mode', 'date', 'narration'], language: 'hi' },
  { intent: 'CANCEL', tokens: ['rad', 'cancel'], requiredGroups: [], optionalGroups: [], language: 'hi' },
  { intent: 'CONFIRM_WORDS', tokens: ['haan', 'ha', 'sari', 'theek'], requiredGroups: [], optionalGroups: [], language: 'hi' },

  // --- Kannada
  { intent: 'QUERY_BALANCE', tokens: ['eshtu', 'baaki'], requiredGroups: ['party'], optionalGroups: [], language: 'kn' },
  { intent: 'DRAFT_RECEIPT', tokens: ['banditu', 'bandide'], requiredGroups: ['party', 'amount'], optionalGroups: [], language: 'kn' },
  { intent: 'DRAFT_PAYMENT', tokens: ['kottide', 'kottitu'], requiredGroups: ['party', 'amount'], optionalGroups: [], language: 'kn' },
  { intent: 'CONFIRM_WORDS', tokens: ['howdu', 'sari'], requiredGroups: [], optionalGroups: [], language: 'kn' },
];

export const MODE_WORDS: Record<string, 'cash' | 'bank' | 'upi' | 'cheque' | 'neft' | 'online'> = {
  cash: 'cash', nagad: 'cash', naqad: 'cash', rok: 'cash',
  bank: 'bank', account: 'bank', khate: 'bank',
  gpay: 'upi', 'google pay': 'upi', phonepe: 'upi', paytm: 'upi', upi: 'upi',
  cheque: 'cheque', check: 'cheque',
  neft: 'neft', rtgs: 'neft', imps: 'neft',
  online: 'online',
};

export const HELP_LIST = [
  'Balances: "What is the cash balance?", "Bank balance", "How much does Sample Customer A owe?", "Sample Customer A ka kitna baaki hai?"',
  'Business summary: "Sales this month", "Purchases this month", "Top 5 customers owing", "GST payable this month"',
  'Inventory: "Stock of PVC Pipe" or "Available quantity of Cement"',
  'Vouchers (draft only): "Received 5000 from Sample Customer A in cash today", "Paanch hazaar Sample Customer A se cash mila", "Paid 1.5 lakh to Sample Supplier A by UPI"',
];
