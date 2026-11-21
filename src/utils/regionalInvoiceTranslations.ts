/**
 * LekhaPro: Regional Invoice Translations
 * Multi-lingual invoice printing support for Indian languages
 * English, Hindi, Gujarati, Marathi, Tamil
 * Rule: Strictly < 300 lines.
 */

export type InvoiceLanguage = 'en' | 'hi' | 'gu' | 'mr' | 'ta';

export interface InvoiceDictionary {
  taxInvoice: string;
  billOfSupply: string;
  receiptVoucher: string;
  paymentVoucher: string;
  invoiceNo: string;
  date: string;
  placeOfSupply: string;
  billTo: string;
  shipTo: string;
  gstin: string;
  pan: string;
  itemDescription: string;
  hsnSac: string;
  qty: string;
  rate: string;
  amount: string;
  discount: string;
  taxableAmount: string;
  cgst: string;
  sgst: string;
  igst: string;
  totalGst: string;
  grandTotal: string;
  amountInWords: string;
  bankDetails: string;
  bankName: string;
  accountNo: string;
  ifscCode: string;
  termsAndConditions: string;
  authorisedSignatory: string;
}

export const INVOICE_TRANSLATIONS: Record<InvoiceLanguage, InvoiceDictionary> = {
  en: {
    taxInvoice: 'TAX INVOICE',
    billOfSupply: 'BILL OF SUPPLY',
    receiptVoucher: 'RECEIPT VOUCHER',
    paymentVoucher: 'PAYMENT VOUCHER',
    invoiceNo: 'Invoice No.',
    date: 'Date',
    placeOfSupply: 'Place of Supply',
    billTo: 'Bill To (Customer)',
    shipTo: 'Ship To (Consignee)',
    gstin: 'GSTIN',
    pan: 'PAN',
    itemDescription: 'Item Description',
    hsnSac: 'HSN / SAC',
    qty: 'Quantity',
    rate: 'Rate (₹)',
    amount: 'Amount (₹)',
    discount: 'Discount',
    taxableAmount: 'Taxable Value',
    cgst: 'Central Tax (CGST)',
    sgst: 'State Tax (SGST)',
    igst: 'Integrated Tax (IGST)',
    totalGst: 'Total Tax',
    grandTotal: 'Grand Total',
    amountInWords: 'Amount in Words',
    bankDetails: 'Bank Account Details',
    bankName: 'Bank Name',
    accountNo: 'A/c No.',
    ifscCode: 'IFSC Code',
    termsAndConditions: 'Terms & Conditions',
    authorisedSignatory: 'Authorised Signatory'
  },
  hi: {
    taxInvoice: 'कर बीजक (TAX INVOICE)',
    billOfSupply: 'सप्लाई का बिल (BILL OF SUPPLY)',
    receiptVoucher: 'प्राप्ति वाउचर (RECEIPT)',
    paymentVoucher: 'भुगतान वाउचर (PAYMENT)',
    invoiceNo: 'बीजक संख्या',
    date: 'दिनांक',
    placeOfSupply: 'सप्लाई का स्थान',
    billTo: 'क्रेता विवरण (Bill To)',
    shipTo: 'माल प्राप्तकर्ता (Ship To)',
    gstin: 'जीएसटीआईएन (GSTIN)',
    pan: 'पैन (PAN)',
    itemDescription: 'सामग्री / सेवा विवरण',
    hsnSac: 'एचएसएन / एसएससी',
    qty: 'मात्रा',
    rate: 'दर (₹)',
    amount: 'राशि (₹)',
    discount: 'छूट',
    taxableAmount: 'कर योग्य मूल्य',
    cgst: 'केंद्रीय कर (CGST)',
    sgst: 'राज्य कर (SGST)',
    igst: 'एकीकृत कर (IGST)',
    totalGst: 'कुल कर राशि',
    grandTotal: 'कुल योग (Grand Total)',
    amountInWords: 'शब्दों में राशि',
    bankDetails: 'बैंक खाता विवरण',
    bankName: 'बैंक का नाम',
    accountNo: 'खाता संख्या',
    ifscCode: 'आईएफएससी कोड',
    termsAndConditions: 'नियम एवं शर्तें',
    authorisedSignatory: 'अधिकृत हस्ताक्षरकर्ता'
  },
  gu: {
    taxInvoice: 'ટેક્સ ઇનવોઇસ (TAX INVOICE)',
    billOfSupply: 'બિલ ઓફ સપ્લાય',
    receiptVoucher: 'પહોંચ વાઉચર (RECEIPT)',
    paymentVoucher: 'ચુકવણી વાઉચર (PAYMENT)',
    invoiceNo: 'ઇનવોઇસ નં.',
    date: 'તારીખ',
    placeOfSupply: 'સપ્લાયનું સ્થળ',
    billTo: 'ગ્રાહક વિગત (Bill To)',
    shipTo: 'માલ મેળવનાર (Ship To)',
    gstin: 'જીએસટી નંબર (GSTIN)',
    pan: 'પાન (PAN)',
    itemDescription: 'વસ્તુ / સેવાની વિગત',
    hsnSac: 'એચએસએન કોડ',
    qty: 'જથ્થો',
    rate: 'ભાવ (₹)',
    amount: 'રકમ (₹)',
    discount: 'વળતર (Discount)',
    taxableAmount: 'કરપાત્ર રકમ',
    cgst: 'કેન્દ્રીય કર (CGST)',
    sgst: 'રાજ્ય કર (SGST)',
    igst: 'સંકલિત કર (IGST)',
    totalGst: 'કુલ કર રકમ',
    grandTotal: 'કુલ રકમ (Grand Total)',
    amountInWords: 'શબ્દોમાં રકમ',
    bankDetails: 'બેંક ખાતાની વિગત',
    bankName: 'બેંકનું નામ',
    accountNo: 'ખાતા નંબર',
    ifscCode: 'આઈએફએસસી કોડ',
    termsAndConditions: 'નિયમો અને શરતો',
    authorisedSignatory: 'અધિકૃત સહી કરનાર'
  },
  mr: {
    taxInvoice: 'कर बीजक (TAX INVOICE)',
    billOfSupply: 'पुरवठा बिल (BILL OF SUPPLY)',
    receiptVoucher: 'पावती व्हाउचर',
    paymentVoucher: 'देयक व्हाउचर',
    invoiceNo: 'बीजक क्रमांक',
    date: 'तारीख / दिनांक',
    placeOfSupply: 'पुरवठ्याचे ठिकाण',
    billTo: 'ग्राहक तपशील (Bill To)',
    shipTo: 'माल स्वीकारणारा (Ship To)',
    gstin: 'जीएसटीआयएन (GSTIN)',
    pan: 'पॅन (PAN)',
    itemDescription: 'वस्तू / सेवा तपशील',
    hsnSac: 'एचएसएन कोड',
    qty: 'प्रमाण (नग)',
    rate: 'दर (₹)',
    amount: 'रक्कम (₹)',
    discount: 'सूट',
    taxableAmount: 'करपात्र रक्कम',
    cgst: 'केंद्रीय कर (CGST)',
    sgst: 'राज्य कर (SGST)',
    igst: 'एकात्मिक कर (IGST)',
    totalGst: 'एकूण कर',
    grandTotal: 'एकूण देय रक्कम',
    amountInWords: 'अक्षरी रक्कम',
    bankDetails: 'बँक खाते तपशील',
    bankName: 'बँकेचे नाव',
    accountNo: 'खाते क्र.',
    ifscCode: 'आयएफएससी कोड',
    termsAndConditions: 'नियम व अटी',
    authorisedSignatory: 'अधिकृत स्वाक्षरीकर्ता'
  },
  ta: {
    taxInvoice: 'வரி விலைப்பட்டியல் (TAX INVOICE)',
    billOfSupply: 'வழங்கல் ரசீது',
    receiptVoucher: 'ரசீது வவுச்சர்',
    paymentVoucher: 'பட்டுவாடா வவுச்சர்',
    invoiceNo: 'விலைப்பட்டியல் எண்',
    date: 'தேதி',
    placeOfSupply: 'விநியோக இடம்',
    billTo: 'வாங்குபவர் விபரம்',
    shipTo: 'பொருளைப் பெறுபவர்',
    gstin: 'ஜிஎஸ்டி எண் (GSTIN)',
    pan: 'பான் எண் (PAN)',
    itemDescription: 'பொருள் / சேவை விவரம்',
    hsnSac: 'எச்எஸ்என் குறியீடு',
    qty: 'அளவு',
    rate: 'விலை (₹)',
    amount: 'தொகை (₹)',
    discount: 'தள்ளுபடி',
    taxableAmount: 'வரிக்குரிய மதிப்பு',
    cgst: 'மத்திய வரி (CGST)',
    sgst: 'மாநில வரி (SGST)',
    igst: 'ஒருங்கிணைந்த வரி (IGST)',
    totalGst: 'மொத்த வரி',
    grandTotal: 'மொத்த தொகை',
    amountInWords: 'சொற்களில் தொகை',
    bankDetails: 'வங்கி கணக்கு விவரங்கள்',
    bankName: 'வங்கி பெயர்',
    accountNo: 'கணக்கு எண்',
    ifscCode: 'ஐஎஃப்எஸ்சி குறியீடு',
    termsAndConditions: 'விதிமுறைகள் & நிபந்தனைகள்',
    authorisedSignatory: 'அங்கீகரிக்கப்பட்ட கையொப்பம்'
  }
};

export function getInvoiceTranslation(lang: InvoiceLanguage = 'en'): InvoiceDictionary {
  return INVOICE_TRANSLATIONS[lang] || INVOICE_TRANSLATIONS.en;
}
