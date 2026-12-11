/**
 * Utility functions for exact currency handling in Paise (avoiding floating point errors)
 * and Indian Numbering System formatting (Lakhs, Crores).
 */

export function paiseToRupees(paise: number): number {
  return (paise || 0) / 100;
}

export function rupeesToPaise(rupees: number | string): number {
  if (typeof rupees === 'string') {
    const cleaned = rupees.replace(/[^0-9.-]+/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : Math.round(num * 100);
  }
  return isNaN(rupees) ? 0 : Math.round(rupees * 100);
}

/**
 * Formats paise into Indian Rupee format: e.g. 12345678 => "₹1,23,456.78"
 */
export function formatPaise(paise: number | undefined | null, includeSymbol: boolean = true): string {
  if (paise === undefined || paise === null || isNaN(paise)) {
    return includeSymbol ? '₹0.00' : '0.00';
  }

  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = Math.floor(absPaise / 100);
  const fraction = absPaise % 100;

  const fractionStr = fraction.toString().padStart(2, '0');

  // Format integer part using Indian grouping: last 3 digits, then groups of 2
  const rupeesStr = rupees.toString();
  let formattedInteger = '';

  if (rupeesStr.length <= 3) {
    formattedInteger = rupeesStr;
  } else {
    const lastThree = rupeesStr.substring(rupeesStr.length - 3);
    const rest = rupeesStr.substring(0, rupeesStr.length - 3);
    // Group remaining into pairs of 2
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedInteger = groupedRest + ',' + lastThree;
  }

  const result = `${formattedInteger}.${fractionStr}`;
  const prefix = isNegative ? '-' : '';
  const symbol = includeSymbol ? '₹' : '';

  return `${prefix}${symbol}${result}`;
}

/**
 * Converts paise into Indian English words for invoices and vouchers
 * e.g., 125050 => "Rupees One Thousand Two Hundred Fifty and Fifty Paise Only"
 */
export function numberToIndianWords(paise: number): string {
  if (!paise || paise === 0) return 'Rupees Zero Only';

  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = Math.floor(absPaise / 100);
  const paiseFrac = absPaise % 100;

  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ',
    'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ',
    'Seventeen ', 'Eighteen ', 'Nineteen '
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertNumber(n: number): string {
    if (n === 0) return '';
    let str = '';

    if (Math.floor(n / 10000000) > 0) {
      str += convertNumber(Math.floor(n / 10000000)) + 'Crore ';
      n %= 10000000;
    }
    if (Math.floor(n / 100000) > 0) {
      str += convertNumber(Math.floor(n / 100000)) + 'Lakh ';
      n %= 100000;
    }
    if (Math.floor(n / 1000) > 0) {
      str += convertNumber(Math.floor(n / 1000)) + 'Thousand ';
      n %= 1000;
    }
    if (Math.floor(n / 100) > 0) {
      str += convertNumber(Math.floor(n / 100)) + 'Hundred ';
      n %= 100;
    }
    if (n > 0) {
      if (n < 20) {
        str += a[n];
      } else {
        str += b[Math.floor(n / 10)] + ' ' + a[n % 10];
      }
    }
    return str;
  }

  const rupeeWords = rupees === 0 ? 'Zero' : convertNumber(rupees).replace(/\s+/g, ' ').trim();
  let words = `${isNegative ? 'Minus ' : ''}Rupees ${rupeeWords}`;
  if (paiseFrac > 0) {
    words += ` and ${convertNumber(paiseFrac).replace(/\s+/g, ' ').trim()} Paise`;
  }
  words += ' Only';
  return words;
}

export function generateId(prefix: string = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
}

export function getTodayIsoString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function clampDateToCompanyFy(
  dateIso: string,
  fyStart?: string | null,
  fyEnd?: string | null
): string {
  const d = dateIso || getTodayIsoString();
  if (fyStart && d < fyStart) return fyStart;
  if (fyEnd && d > fyEnd) return fyEnd;
  return d;
}

export function formatDateToDisplay(isoDateStr: string): string {
  if (!isoDateStr) return '';
  const parts = isoDateStr.split('-');
  if (parts.length !== 3) return isoDateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const monthName = months[monthIdx] || parts[1];
  return `${parseInt(parts[2], 10)}-${monthName}-${parts[0]}`;
}

export function extractStateCodeFromGstin(gstin: string): string {
  if (!gstin || gstin.length < 2) return '';
  return gstin.substring(0, 2);
}

/**
 * Formats integer thousandths (qty_milli) to a clean human-readable quantity string.
 * e.g., 2500 with decimalPlaces=2 => "2.50"
 * e.g., 2500 with decimalPlaces=0 => "2.5"
 * e.g., 10000 with decimalPlaces=0 => "10"
 */
export function formatQty(qtyMilli: number | undefined | null, decimalPlaces: number = 0): string {
  if (qtyMilli === undefined || qtyMilli === null || isNaN(qtyMilli)) {
    return (0).toFixed(decimalPlaces);
  }

  const standard = qtyMilli / 1000;
  if (decimalPlaces > 0) {
    return standard.toFixed(decimalPlaces);
  }

  return Number.isInteger(standard)
    ? standard.toString()
    : standard.toFixed(3).replace(/\.?0+$/, '');
}

/**
 * Parses user input string into an INTEGER number of thousandths (qty_milli).
 * 2.5 kg = 2500
 * 10 pcs = 10000
 * 0.001 = 1
 * Negative throws an Error.
 */
export function parseQty(input: string | number): number {
  if (typeof input === 'number') {
    if (isNaN(input)) return 0;
    if (input < 0) {
      throw new Error('Quantity cannot be negative.');
    }
    return Math.round(input * 1000);
  }

  const str = (input || '').trim();
  if (!str) return 0;

  const match = str.match(/^[-+]?[0-9]*\.?[0-9]+/);
  if (!match) return 0;

  const num = parseFloat(match[0]);
  if (isNaN(num)) return 0;
  if (num < 0) {
    throw new Error('Quantity cannot be negative.');
  }

  return Math.round(num * 1000);
}

export type ReportScaleFactor = 'actual' | 'hundreds' | 'thousands' | 'lakhs' | 'crores';

const SCALE_DIVISORS: Record<ReportScaleFactor, number> = {
  actual: 1,
  hundreds: 100,
  thousands: 1000,
  lakhs: 100000,
  crores: 10000000
};

export const SCALE_UNIT_LABELS: Record<ReportScaleFactor, string> = {
  actual: 'Actuals (₹)',
  hundreds: '₹ in Hundreds',
  thousands: '₹ in Thousands',
  lakhs: '₹ in Lakhs',
  crores: '₹ in Crores'
};

/**
 * Formats paise scaled by an accounting unit factor (e.g. Lakhs / Crores)
 * using integer arithmetic and the central Indian Rupee formatter.
 */
export function formatScaledPaise(
  paise: number | undefined | null,
  scale: ReportScaleFactor = 'actual',
  includeSymbol: boolean = true
): string {
  const raw = paise || 0;
  const divisor = SCALE_DIVISORS[scale] || 1;
  if (divisor === 1) return formatPaise(raw, includeSymbol);
  const scaledPaise = Math.round(raw / divisor);
  return formatPaise(scaledPaise, includeSymbol);
}
